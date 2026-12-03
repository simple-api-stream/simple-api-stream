import {
  EndArrayEvent,
  EndCodeWithScopeEvent,
  EndDocumentEvent,
  EndMapEvent,
  KeyEvent,
  StartArrayEvent,
  StartCodeWithScopeEvent,
  StartDocumentEvent,
  StartMapEvent,
  ValueBinaryEvent,
  ValueBooleanEvent,
  ValueDBPointerEvent,
  ValueDateTimeEvent,
  ValueDecimal128Event,
  ValueDoubleEvent,
  ValueInt32Event,
  ValueInt64Event,
  ValueJavaScriptEvent,
  ValueMaxKeyEvent,
  ValueMinKeyEvent,
  ValueNullEvent,
  ValueObjectIdEvent,
  ValueRegExpEvent,
  ValueStringEvent,
  ValueSymbolEvent,
  ValueTimestampEvent,
  ValueUndefinedEvent,
} from "./event/index.js";
import type { SABEventInterface } from "./event-interface/index.js";
import { BSON_TYPE } from "./values.js";

/**
 * Error thrown by `BinaryToEventParser` when invalid or truncated BSON input is encountered.
 */
export class BinaryToEventParserError extends Error {
  /**
   * Creates a new `BinaryToEventParserError`.
   *
   * @param message Human-readable description of the BSON parse error.
   */
  constructor(message: string) {
    super(message);
    this.name = "BinaryToEventParserError";
  }
}

/**
 * Configuration options for `BinaryToEventParser` / `BinaryToEventTransformStream` / `BinaryToEventWritableStream`.
 */
export type BinaryToEventParserOptions = {
  /** When `true`, allows multiple concatenated BSON documents (e.g. `mongodump` `.bson` files; default: `false`). */
  multiple?: boolean
  /** Maximum container nesting depth (default: `128`). */
  maxDepth?: number
};

type Frame = {
  kind: "map" | "array" | "codeWithScope"
  endOffset: number
};

type State =
  | { kind: "doc-size" }
  | { kind: "element-type" }
  | { kind: "element-key", elemType: number }
  | { kind: "fixed-value", elemType: number, size: number }
  | { kind: "string-len", elemType: number }
  | { kind: "string-bytes", elemType: number, length: number }
  | { kind: "binary-len" }
  | { kind: "binary-body", length: number }
  | { kind: "regexp-pattern" }
  | { kind: "regexp-options", pattern: string }
  | { kind: "dbpointer-len" }
  | { kind: "dbpointer-str", length: number }
  | { kind: "dbpointer-oid", namespace: string }
  | { kind: "cws-total-size" }
  | { kind: "cws-code-len", endOffset: number }
  | { kind: "cws-code-bytes", endOffset: number, length: number }
  | { kind: "cws-scope-size" };

const textDecoder = new TextDecoder("utf-8");

/**
 * Incremental streaming BSON 1.1 parser that emits SAB events chunk by chunk.
 */
export class BinaryToEventParser {
  readonly #multiple: boolean;
  readonly #maxDepth: number;
  readonly #onEvent: (event: SABEventInterface) => void;

  #buf: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(0));
  #offset = 0;
  #absOffset = 0;
  #frames: Frame[] = [];
  #state: State = { kind: "doc-size" };
  #completedDocs = 0;

  /**
   * Creates a new `BinaryToEventParser`.
   *
   * @param onEvent Callback invoked for each parsed SAB event.
   * @param options Optional parser configuration.
   */
  constructor(onEvent: (event: SABEventInterface) => void, options?: BinaryToEventParserOptions) {
    this.#onEvent = onEvent;
    this.#multiple = options?.multiple ?? false;
    this.#maxDepth = options?.maxDepth ?? 128;
  }

  /**
   * Feeds a chunk of BSON bytes into the incremental parser.
   *
   * @param chunk Incoming byte chunk to parse.
   */
  write(chunk: Uint8Array): void {
    if (chunk.byteLength === 0) return;
    this.#append(chunk);
    this.#drain();
  }

  end(): void {
    if (this.#frames.length > 0 || this.#available() > 0) {
      throw new BinaryToEventParserError("Unexpected end of BSON input");
    }
    if (this.#completedDocs === 0 && !this.#multiple) {
      throw new BinaryToEventParserError("Unexpected end of BSON input: empty stream");
    }
  }

  #available(): number {
    return this.#buf.byteLength - this.#offset;
  }

  #append(chunk: Uint8Array): void {
    const remaining = this.#available();
    const next = new Uint8Array(new ArrayBuffer(remaining + chunk.byteLength));
    if (remaining > 0) {
      next.set(this.#buf.subarray(this.#offset), 0);
    }
    next.set(chunk, remaining);
    this.#buf = next;
    this.#offset = 0;
  }

  #compact(): void {
    const remaining = this.#available();
    if (remaining === 0) {
      this.#buf = new Uint8Array(new ArrayBuffer(0));
      this.#offset = 0;
    }
    else if (this.#offset > 4096 && this.#offset * 2 >= this.#buf.byteLength) {
      const next = new Uint8Array(new ArrayBuffer(remaining));
      next.set(this.#buf.subarray(this.#offset));
      this.#buf = next;
      this.#offset = 0;
    }
  }

  #readInt32(): number {
    const dv = new DataView(this.#buf.buffer, this.#buf.byteOffset + this.#offset, 4);
    const val = dv.getInt32(0, true);
    this.#offset += 4;
    this.#absOffset += 4;
    return val;
  }

  #readBytes(n: number): Uint8Array<ArrayBuffer> {
    const slice = new Uint8Array(new ArrayBuffer(n));
    slice.set(this.#buf.subarray(this.#offset, this.#offset + n));
    this.#offset += n;
    this.#absOffset += n;
    return slice;
  }

  #tryReadCString(): string | null {
    const nulIdx = this.#buf.indexOf(0, this.#offset);
    if (nulIdx === -1) return null;
    const str = textDecoder.decode(this.#buf.subarray(this.#offset, nulIdx));
    const consumed = nulIdx - this.#offset + 1;
    this.#offset = nulIdx + 1;
    this.#absOffset += consumed;
    return str;
  }

  #pushFrame(kind: Frame["kind"], size: number): void {
    if (size < 5) {
      throw new BinaryToEventParserError(`Invalid BSON document size: ${size}`);
    }
    if (this.#frames.length >= this.#maxDepth) {
      throw new BinaryToEventParserError(`Maximum BSON nesting depth (${this.#maxDepth}) exceeded`);
    }
    const endOffset = this.#absOffset - 4 + size;
    const parent = this.#frames[this.#frames.length - 1];
    if (parent && endOffset > parent.endOffset) {
      throw new BinaryToEventParserError("Nested BSON document exceeds parent boundary");
    }
    this.#frames.push({ kind, endOffset });
  }

  #afterValue(): void {
    this.#state = { kind: "element-type" };
    // Check if we just finished a code_w_s scope document
    while (this.#frames.length > 0) {
      const top = this.#frames[this.#frames.length - 1];
      if (top.kind === "codeWithScope") {
        if (this.#absOffset !== top.endOffset) {
          throw new BinaryToEventParserError("BSON code_w_s size mismatch");
        }
        this.#frames.pop();
        this.#onEvent(new EndCodeWithScopeEvent());
        continue;
      }
      break;
    }
  }

  #drain(): void {
    for (;;) {
      const state = this.#state;

      if (state.kind === "doc-size") {
        if (this.#available() < 4) break;
        if (this.#completedDocs > 0 && !this.#multiple) {
          throw new BinaryToEventParserError("Unexpected trailing data after BSON document");
        }
        const size = this.#readInt32();
        this.#pushFrame("map", size);
        this.#onEvent(new StartDocumentEvent());
        this.#onEvent(new StartMapEvent());
        this.#state = { kind: "element-type" };
        continue;
      }

      if (state.kind === "element-type") {
        if (this.#available() < 1) break;
        const tag = this.#buf[this.#offset];
        this.#offset++;
        this.#absOffset++;

        if (tag === 0x00) {
          const frame = this.#frames.pop()!;
          if (this.#absOffset !== frame.endOffset) {
            throw new BinaryToEventParserError(
              `BSON document size mismatch: expected end at ${frame.endOffset}, got ${this.#absOffset}`,
            );
          }
          if (frame.kind === "array") {
            this.#onEvent(new EndArrayEvent());
          }
          else {
            this.#onEvent(new EndMapEvent());
          }

          if (this.#frames.length === 0) {
            this.#onEvent(new EndDocumentEvent());
            this.#completedDocs++;
            this.#state = { kind: "doc-size" };
          }
          else {
            this.#afterValue();
          }
          continue;
        }

        const top = this.#frames[this.#frames.length - 1];
        if (this.#absOffset >= top.endOffset) {
          throw new BinaryToEventParserError("BSON element exceeds document boundary");
        }
        this.#state = { kind: "element-key", elemType: tag };
        continue;
      }

      if (state.kind === "element-key") {
        const key = this.#tryReadCString();
        if (key === null) break;
        const top = this.#frames[this.#frames.length - 1];
        if (top.kind === "map") {
          this.#onEvent(new KeyEvent(key));
        }

        const t = state.elemType;
        switch (t) {
          case BSON_TYPE.DOUBLE:
          case BSON_TYPE.DATETIME:
          case BSON_TYPE.TIMESTAMP:
          case BSON_TYPE.INT64:
            this.#state = { kind: "fixed-value", elemType: t, size: 8 };
            break;
          case BSON_TYPE.INT32:
            this.#state = { kind: "fixed-value", elemType: t, size: 4 };
            break;
          case BSON_TYPE.BOOLEAN:
            this.#state = { kind: "fixed-value", elemType: t, size: 1 };
            break;
          case BSON_TYPE.OBJECT_ID:
            this.#state = { kind: "fixed-value", elemType: t, size: 12 };
            break;
          case BSON_TYPE.DECIMAL128:
            this.#state = { kind: "fixed-value", elemType: t, size: 16 };
            break;
          case BSON_TYPE.STRING:
          case BSON_TYPE.JAVASCRIPT:
          case BSON_TYPE.SYMBOL:
            this.#state = { kind: "string-len", elemType: t };
            break;
          case BSON_TYPE.DOCUMENT:
          case BSON_TYPE.ARRAY:
            this.#state = { kind: "fixed-value", elemType: t, size: 4 };
            break;
          case BSON_TYPE.BINARY:
            this.#state = { kind: "binary-len" };
            break;
          case BSON_TYPE.REGEXP:
            this.#state = { kind: "regexp-pattern" };
            break;
          case BSON_TYPE.DB_POINTER:
            this.#state = { kind: "dbpointer-len" };
            break;
          case BSON_TYPE.JAVASCRIPT_WITH_SCOPE:
            this.#state = { kind: "cws-total-size" };
            break;
          case BSON_TYPE.UNDEFINED:
            this.#onEvent(new ValueUndefinedEvent());
            this.#afterValue();
            break;
          case BSON_TYPE.NULL:
            this.#onEvent(new ValueNullEvent());
            this.#afterValue();
            break;
          case BSON_TYPE.MIN_KEY:
            this.#onEvent(new ValueMinKeyEvent());
            this.#afterValue();
            break;
          case BSON_TYPE.MAX_KEY:
            this.#onEvent(new ValueMaxKeyEvent());
            this.#afterValue();
            break;
          default:
            throw new BinaryToEventParserError(`Unsupported BSON element type: 0x${t.toString(16)}`);
        }
        continue;
      }

      if (state.kind === "fixed-value") {
        if (this.#available() < state.size) break;
        const dv = new DataView(this.#buf.buffer, this.#buf.byteOffset + this.#offset, state.size);

        switch (state.elemType) {
          case BSON_TYPE.DOUBLE: {
            const val = dv.getFloat64(0, true);
            this.#offset += 8;
            this.#absOffset += 8;
            this.#onEvent(new ValueDoubleEvent(val));
            this.#afterValue();
            break;
          }
          case BSON_TYPE.INT32: {
            const val = dv.getInt32(0, true);
            this.#offset += 4;
            this.#absOffset += 4;
            this.#onEvent(new ValueInt32Event(val));
            this.#afterValue();
            break;
          }
          case BSON_TYPE.INT64: {
            const val = dv.getBigInt64(0, true);
            this.#offset += 8;
            this.#absOffset += 8;
            this.#onEvent(new ValueInt64Event(val));
            this.#afterValue();
            break;
          }
          case BSON_TYPE.DATETIME: {
            const val = dv.getBigInt64(0, true);
            this.#offset += 8;
            this.#absOffset += 8;
            this.#onEvent(new ValueDateTimeEvent(val));
            this.#afterValue();
            break;
          }
          case BSON_TYPE.TIMESTAMP: {
            const inc = dv.getUint32(0, true);
            const sec = dv.getUint32(4, true);
            this.#offset += 8;
            this.#absOffset += 8;
            this.#onEvent(new ValueTimestampEvent(sec, inc));
            this.#afterValue();
            break;
          }
          case BSON_TYPE.BOOLEAN: {
            const b = this.#buf[this.#offset];
            this.#offset += 1;
            this.#absOffset += 1;
            if (b !== 0x00 && b !== 0x01) {
              throw new BinaryToEventParserError(`Invalid BSON boolean byte: 0x${b.toString(16)}`);
            }
            this.#onEvent(new ValueBooleanEvent(b === 0x01));
            this.#afterValue();
            break;
          }
          case BSON_TYPE.OBJECT_ID: {
            const bytes = this.#readBytes(12);
            this.#onEvent(new ValueObjectIdEvent(bytes));
            this.#afterValue();
            break;
          }
          case BSON_TYPE.DECIMAL128: {
            const bytes = this.#readBytes(16);
            this.#onEvent(new ValueDecimal128Event(bytes));
            this.#afterValue();
            break;
          }
          case BSON_TYPE.DOCUMENT: {
            const size = this.#readInt32();
            this.#pushFrame("map", size);
            this.#onEvent(new StartMapEvent());
            this.#state = { kind: "element-type" };
            break;
          }
          case BSON_TYPE.ARRAY: {
            const size = this.#readInt32();
            this.#pushFrame("array", size);
            this.#onEvent(new StartArrayEvent());
            this.#state = { kind: "element-type" };
            break;
          }
        }
        continue;
      }

      if (state.kind === "string-len") {
        if (this.#available() < 4) break;
        const len = this.#readInt32();
        if (len < 1) {
          throw new BinaryToEventParserError(`Invalid BSON string length: ${len}`);
        }
        this.#state = { kind: "string-bytes", elemType: state.elemType, length: len };
        continue;
      }

      if (state.kind === "string-bytes") {
        if (this.#available() < state.length) break;
        if (this.#buf[this.#offset + state.length - 1] !== 0x00) {
          throw new BinaryToEventParserError("BSON string missing NUL terminator");
        }
        const str = textDecoder.decode(this.#buf.subarray(this.#offset, this.#offset + state.length - 1));
        this.#offset += state.length;
        this.#absOffset += state.length;

        if (state.elemType === BSON_TYPE.STRING) {
          this.#onEvent(new ValueStringEvent(str));
        }
        else if (state.elemType === BSON_TYPE.JAVASCRIPT) {
          this.#onEvent(new ValueJavaScriptEvent(str));
        }
        else {
          this.#onEvent(new ValueSymbolEvent(str));
        }
        this.#afterValue();
        continue;
      }

      if (state.kind === "binary-len") {
        if (this.#available() < 4) break;
        const len = this.#readInt32();
        if (len < 0) {
          throw new BinaryToEventParserError(`Invalid BSON binary length: ${len}`);
        }
        this.#state = { kind: "binary-body", length: len };
        continue;
      }

      if (state.kind === "binary-body") {
        if (this.#available() < state.length + 1) break;
        const subtype = this.#buf[this.#offset];
        this.#offset += 1;
        this.#absOffset += 1;
        const bytes = this.#readBytes(state.length);
        this.#onEvent(new ValueBinaryEvent(bytes, subtype));
        this.#afterValue();
        continue;
      }

      if (state.kind === "regexp-pattern") {
        const pattern = this.#tryReadCString();
        if (pattern === null) break;
        this.#state = { kind: "regexp-options", pattern };
        continue;
      }

      if (state.kind === "regexp-options") {
        const options = this.#tryReadCString();
        if (options === null) break;
        this.#onEvent(new ValueRegExpEvent(state.pattern, options));
        this.#afterValue();
        continue;
      }

      if (state.kind === "dbpointer-len") {
        if (this.#available() < 4) break;
        const len = this.#readInt32();
        if (len < 1) {
          throw new BinaryToEventParserError(`Invalid BSON DBPointer string length: ${len}`);
        }
        this.#state = { kind: "dbpointer-str", length: len };
        continue;
      }

      if (state.kind === "dbpointer-str") {
        if (this.#available() < state.length) break;
        if (this.#buf[this.#offset + state.length - 1] !== 0x00) {
          throw new BinaryToEventParserError("BSON DBPointer namespace missing NUL terminator");
        }
        const namespace = textDecoder.decode(this.#buf.subarray(this.#offset, this.#offset + state.length - 1));
        this.#offset += state.length;
        this.#absOffset += state.length;
        this.#state = { kind: "dbpointer-oid", namespace };
        continue;
      }

      if (state.kind === "dbpointer-oid") {
        if (this.#available() < 12) break;
        const oid = this.#readBytes(12);
        this.#onEvent(new ValueDBPointerEvent(state.namespace, oid));
        this.#afterValue();
        continue;
      }

      if (state.kind === "cws-total-size") {
        if (this.#available() < 4) break;
        const totalSize = this.#readInt32();
        if (totalSize < 14) {
          throw new BinaryToEventParserError(`Invalid BSON code_w_s size: ${totalSize}`);
        }
        const endOffset = this.#absOffset - 4 + totalSize;
        this.#pushFrame("codeWithScope", totalSize);
        this.#state = { kind: "cws-code-len", endOffset };
        continue;
      }

      if (state.kind === "cws-code-len") {
        if (this.#available() < 4) break;
        const len = this.#readInt32();
        if (len < 1) {
          throw new BinaryToEventParserError(`Invalid BSON code_w_s string length: ${len}`);
        }
        this.#state = { kind: "cws-code-bytes", endOffset: state.endOffset, length: len };
        continue;
      }

      if (state.kind === "cws-code-bytes") {
        if (this.#available() < state.length) break;
        if (this.#buf[this.#offset + state.length - 1] !== 0x00) {
          throw new BinaryToEventParserError("BSON code_w_s string missing NUL terminator");
        }
        const code = textDecoder.decode(this.#buf.subarray(this.#offset, this.#offset + state.length - 1));
        this.#offset += state.length;
        this.#absOffset += state.length;
        this.#onEvent(new StartCodeWithScopeEvent(code));
        this.#state = { kind: "cws-scope-size" };
        continue;
      }

      // cws-scope-size
      if (this.#available() < 4) break;
      const scopeSize = this.#readInt32();
      this.#pushFrame("map", scopeSize);
      this.#onEvent(new StartMapEvent());
      this.#state = { kind: "element-type" };
    }

    this.#compact();
  }
}
