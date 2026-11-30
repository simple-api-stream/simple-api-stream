import type { SimpleApiParser } from "@simple-api-stream/core";
import {
  EndArrayEvent,
  EndDocumentEvent,
  EndMapEvent,
  ErrorEvent,
  StartArrayEvent,
  StartDocumentEvent,
  StartMapEvent,
  ValueBooleanEvent,
  ValueBytesEvent,
  ValueExtEvent,
  ValueFloatEvent,
  ValueIntegerEvent,
  ValueNullEvent,
  ValueStringEvent,
} from "./event/index.js";
import type { SAMPHandler } from "./interface/index.js";

/**
 * Error thrown by `MsgPackBinaryToSAMPParser` when encountering malformed MessagePack input.
 */
export class MsgPackBinaryToSAMPParserError extends Error {
  /** Byte offset in the input stream where the error occurred. */
  offset: number;

  constructor(message: string, offset: number, options?: ErrorOptions) {
    super(message, options);
    this.name = "MsgPackBinaryToSAMPParserError";
    this.offset = offset;
  }
}

/**
 * Configuration options for `MsgPackBinaryToSAMPParser`.
 */
export type MsgPackBinaryToSAMPParserOptions = {
  /** Event handler callbacks. */
  handler?: Partial<SAMPHandler>
  /** When `true`, omits `startDocument` and `endDocument` events (default: `false`). */
  skipDocument?: boolean
  /** When `true`, parses concatenated MessagePack messages (e.g. socket / RPC streams; default: `false`). */
  multiple?: boolean
  /** Maximum container nesting depth (default: `512`). */
  maxDepth?: number
  /** When `true`, emits `ErrorEvent` instead of calling `onError` or throwing (default: `false`). */
  errorToEvent?: boolean
};

/**
 * Snapshot of `MsgPackBinaryToSAMPParser` internal state.
 */
export interface MsgPackBinaryToSAMPParserStatus {
  state: "idle" | "parsing" | "ended" | "error"
  offset: number
  depth: number
  documentCount: number
}

type ContainerFrame =
  | { kind: "array", remaining: number }
  | { kind: "map", remaining: number, expectValue: boolean };

const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);
const MIN_SAFE_BIGINT = BigInt(Number.MIN_SAFE_INTEGER);

/**
 * Streaming MessagePack parser that converts `Uint8Array` chunks into SAMP events.
 */
export class MsgPackBinaryToSAMPParser implements SimpleApiParser<Uint8Array> {
  #handler: Partial<SAMPHandler>;
  #skipDocument: boolean;
  #multiple: boolean;
  #maxDepth: number;
  #errorToEvent: boolean;

  #buf: Uint8Array = new Uint8Array(0);
  #pos = 0;
  #totalConsumed = 0;

  #stack: ContainerFrame[] = [];
  #inDocument = false;
  #documentCount = 0;
  #state: "idle" | "parsing" | "ended" | "error" = "idle";

  #utf8Decoder = new TextDecoder("utf-8", { fatal: true });

  constructor(options: MsgPackBinaryToSAMPParserOptions = {}) {
    this.#handler = options.handler ?? {};
    this.#skipDocument = options.skipDocument ?? false;
    this.#multiple = options.multiple ?? false;
    this.#maxDepth = options.maxDepth ?? 512;
    this.#errorToEvent = options.errorToEvent ?? false;
  }

  /**
   * Returns a snapshot of the current parser status.
   */
  get status(): MsgPackBinaryToSAMPParserStatus {
    return {
      state: this.#state,
      offset: this.#totalConsumed + this.#pos,
      depth: this.#stack.length,
      documentCount: this.#documentCount,
    };
  }

  /**
   * Feeds a `Uint8Array` chunk of MessagePack bytes into the parser.
   */
  enqueue(chunk: Uint8Array): void {
    if (this.#state === "error" || this.#state === "ended") return;
    if (chunk.byteLength === 0) return;

    this.#appendBuffer(chunk);
    this.#state = "parsing";

    try {
      this.#parseLoop();
    }
    catch (err) {
      this.#handleError(err);
    }
    finally {
      this.#compactBuffer();
    }
  }

  /**
   * Finalizes parsing and validates that no truncated item or open container remains.
   */
  flush(): void {
    if (this.#state === "error" || this.#state === "ended") return;

    try {
      if (this.#pos < this.#buf.byteLength) {
        throw this.#error("Unexpected end of MessagePack input (truncated item)");
      }
      if (this.#stack.length > 0) {
        throw this.#error("Unexpected end of MessagePack input (unclosed container)");
      }
      if (!this.#multiple && this.#documentCount === 0) {
        throw this.#error("Empty MessagePack input");
      }
      this.#state = "ended";
    }
    catch (err) {
      this.#handleError(err);
    }
  }

  #appendBuffer(chunk: Uint8Array): void {
    const remaining = this.#buf.byteLength - this.#pos;
    if (remaining === 0) {
      this.#buf = chunk;
      this.#pos = 0;
      return;
    }
    const next = new Uint8Array(remaining + chunk.byteLength);
    next.set(this.#buf.subarray(this.#pos), 0);
    next.set(chunk, remaining);
    this.#buf = next;
    this.#pos = 0;
  }

  #compactBuffer(): void {
    if (this.#pos === 0) return;
    this.#totalConsumed += this.#pos;
    if (this.#pos >= this.#buf.byteLength) {
      this.#buf = new Uint8Array(0);
    }
    else {
      this.#buf = this.#buf.subarray(this.#pos);
    }
    this.#pos = 0;
  }

  #error(message: string): MsgPackBinaryToSAMPParserError {
    return new MsgPackBinaryToSAMPParserError(message, this.#totalConsumed + this.#pos);
  }

  #handleError(err: unknown): void {
    this.#state = "error";
    if (this.#errorToEvent) {
      this.#handler.onErrorEvent?.(new ErrorEvent(err));
      return;
    }
    if (this.#handler.onError) {
      this.#handler.onError(err);
      return;
    }
    throw err;
  }

  #parseLoop(): void {
    while (this.#pos < this.#buf.byteLength) {
      if (!this.#inDocument && !this.#multiple && this.#documentCount > 0) {
        throw this.#error("Unexpected trailing bytes after MessagePack document");
      }

      if (!this.#inDocument) {
        this.#inDocument = true;
        if (!this.#skipDocument) {
          this.#handler.onStartDocument?.(new StartDocumentEvent());
        }
      }

      const startPos = this.#pos;
      const b = this.#buf[startPos];
      const avail = this.#buf.byteLength - startPos;

      // Positive fixint (0x00..0x7f)
      if (b <= 0x7f) {
        this.#pos = startPos + 1;
        this.#handler.onValue?.(new ValueIntegerEvent(b));
        this.#onItemCompleted();
        continue;
      }

      // Fixmap (0x80..0x8f)
      if (b <= 0x8f) {
        this.#pos = startPos + 1;
        this.#startMap(b & 0x0f);
        continue;
      }

      // Fixarray (0x90..0x9f)
      if (b <= 0x9f) {
        this.#pos = startPos + 1;
        this.#startArray(b & 0x0f);
        continue;
      }

      // Fixstr (0xa0..0xbf)
      if (b <= 0xbf) {
        const len = b & 0x1f;
        if (avail < 1 + len) return;
        this.#pos = startPos + 1;
        this.#emitString(len);
        continue;
      }

      // Negative fixint (0xe0..0xff)
      if (b >= 0xe0) {
        this.#pos = startPos + 1;
        this.#handler.onValue?.(new ValueIntegerEvent(b - 256));
        this.#onItemCompleted();
        continue;
      }

      // 0xc0..0xdf
      switch (b) {
        case 0xc0:
          this.#pos = startPos + 1;
          this.#handler.onValue?.(new ValueNullEvent());
          this.#onItemCompleted();
          break;
        case 0xc1:
          throw this.#error("Invalid MessagePack format byte: 0xc1 (never used)");
        case 0xc2:
          this.#pos = startPos + 1;
          this.#handler.onValue?.(new ValueBooleanEvent(false));
          this.#onItemCompleted();
          break;
        case 0xc3:
          this.#pos = startPos + 1;
          this.#handler.onValue?.(new ValueBooleanEvent(true));
          this.#onItemCompleted();
          break;
        case 0xc4: { // bin 8
          if (avail < 2) return;
          const len = this.#buf[startPos + 1];
          if (avail < 2 + len) return;
          this.#pos = startPos + 2;
          this.#emitBytes(len);
          break;
        }
        case 0xc5: { // bin 16
          if (avail < 3) return;
          const len = (this.#buf[startPos + 1] << 8) | this.#buf[startPos + 2];
          if (avail < 3 + len) return;
          this.#pos = startPos + 3;
          this.#emitBytes(len);
          break;
        }
        case 0xc6: { // bin 32
          if (avail < 5) return;
          const len = this.#view(startPos + 1, 4).getUint32(0, false);
          if (avail < 5 + len) return;
          this.#pos = startPos + 5;
          this.#emitBytes(len);
          break;
        }
        case 0xc7: { // ext 8
          if (avail < 3) return;
          const len = this.#buf[startPos + 1];
          if (avail < 3 + len) return;
          const extType = this.#view(startPos + 2, 1).getInt8(0);
          this.#pos = startPos + 3;
          this.#emitExt(extType, len);
          break;
        }
        case 0xc8: { // ext 16
          if (avail < 4) return;
          const len = (this.#buf[startPos + 1] << 8) | this.#buf[startPos + 2];
          if (avail < 4 + len) return;
          const extType = this.#view(startPos + 3, 1).getInt8(0);
          this.#pos = startPos + 4;
          this.#emitExt(extType, len);
          break;
        }
        case 0xc9: { // ext 32
          if (avail < 6) return;
          const len = this.#view(startPos + 1, 4).getUint32(0, false);
          if (avail < 6 + len) return;
          const extType = this.#view(startPos + 5, 1).getInt8(0);
          this.#pos = startPos + 6;
          this.#emitExt(extType, len);
          break;
        }
        case 0xca: { // float 32
          if (avail < 5) return;
          const val = this.#view(startPos + 1, 4).getFloat32(0, false);
          this.#pos = startPos + 5;
          this.#handler.onValue?.(new ValueFloatEvent(val, 32));
          this.#onItemCompleted();
          break;
        }
        case 0xcb: { // float 64
          if (avail < 9) return;
          const val = this.#view(startPos + 1, 8).getFloat64(0, false);
          this.#pos = startPos + 9;
          this.#handler.onValue?.(new ValueFloatEvent(val, 64));
          this.#onItemCompleted();
          break;
        }
        case 0xcc: { // uint 8
          if (avail < 2) return;
          const val = this.#buf[startPos + 1];
          this.#pos = startPos + 2;
          this.#handler.onValue?.(new ValueIntegerEvent(val));
          this.#onItemCompleted();
          break;
        }
        case 0xcd: { // uint 16
          if (avail < 3) return;
          const val = (this.#buf[startPos + 1] << 8) | this.#buf[startPos + 2];
          this.#pos = startPos + 3;
          this.#handler.onValue?.(new ValueIntegerEvent(val));
          this.#onItemCompleted();
          break;
        }
        case 0xce: { // uint 32
          if (avail < 5) return;
          const val = this.#view(startPos + 1, 4).getUint32(0, false);
          this.#pos = startPos + 5;
          this.#handler.onValue?.(new ValueIntegerEvent(val));
          this.#onItemCompleted();
          break;
        }
        case 0xcf: { // uint 64
          if (avail < 9) return;
          const raw = this.#view(startPos + 1, 8).getBigUint64(0, false);
          this.#pos = startPos + 9;
          this.#handler.onValue?.(new ValueIntegerEvent(raw <= MAX_SAFE_BIGINT ? Number(raw) : raw));
          this.#onItemCompleted();
          break;
        }
        case 0xd0: { // int 8
          if (avail < 2) return;
          const val = this.#view(startPos + 1, 1).getInt8(0);
          this.#pos = startPos + 2;
          this.#handler.onValue?.(new ValueIntegerEvent(val));
          this.#onItemCompleted();
          break;
        }
        case 0xd1: { // int 16
          if (avail < 3) return;
          const val = this.#view(startPos + 1, 2).getInt16(0, false);
          this.#pos = startPos + 3;
          this.#handler.onValue?.(new ValueIntegerEvent(val));
          this.#onItemCompleted();
          break;
        }
        case 0xd2: { // int 32
          if (avail < 5) return;
          const val = this.#view(startPos + 1, 4).getInt32(0, false);
          this.#pos = startPos + 5;
          this.#handler.onValue?.(new ValueIntegerEvent(val));
          this.#onItemCompleted();
          break;
        }
        case 0xd3: { // int 64
          if (avail < 9) return;
          const raw = this.#view(startPos + 1, 8).getBigInt64(0, false);
          this.#pos = startPos + 9;
          const val = raw >= MIN_SAFE_BIGINT && raw <= MAX_SAFE_BIGINT ? Number(raw) : raw;
          this.#handler.onValue?.(new ValueIntegerEvent(val));
          this.#onItemCompleted();
          break;
        }
        case 0xd4: // fixext 1
        case 0xd5: // fixext 2
        case 0xd6: // fixext 4
        case 0xd7: // fixext 8
        case 0xd8: { // fixext 16
          const len = 1 << (b - 0xd4);
          if (avail < 2 + len) return;
          const extType = this.#view(startPos + 1, 1).getInt8(0);
          this.#pos = startPos + 2;
          this.#emitExt(extType, len);
          break;
        }
        case 0xd9: { // str 8
          if (avail < 2) return;
          const len = this.#buf[startPos + 1];
          if (avail < 2 + len) return;
          this.#pos = startPos + 2;
          this.#emitString(len);
          break;
        }
        case 0xda: { // str 16
          if (avail < 3) return;
          const len = (this.#buf[startPos + 1] << 8) | this.#buf[startPos + 2];
          if (avail < 3 + len) return;
          this.#pos = startPos + 3;
          this.#emitString(len);
          break;
        }
        case 0xdb: { // str 32
          if (avail < 5) return;
          const len = this.#view(startPos + 1, 4).getUint32(0, false);
          if (avail < 5 + len) return;
          this.#pos = startPos + 5;
          this.#emitString(len);
          break;
        }
        case 0xdc: { // array 16
          if (avail < 3) return;
          const len = (this.#buf[startPos + 1] << 8) | this.#buf[startPos + 2];
          this.#pos = startPos + 3;
          this.#startArray(len);
          break;
        }
        case 0xdd: { // array 32
          if (avail < 5) return;
          const len = this.#view(startPos + 1, 4).getUint32(0, false);
          this.#pos = startPos + 5;
          this.#startArray(len);
          break;
        }
        case 0xde: { // map 16
          if (avail < 3) return;
          const len = (this.#buf[startPos + 1] << 8) | this.#buf[startPos + 2];
          this.#pos = startPos + 3;
          this.#startMap(len);
          break;
        }
        case 0xdf: { // map 32
          if (avail < 5) return;
          const len = this.#view(startPos + 1, 4).getUint32(0, false);
          this.#pos = startPos + 5;
          this.#startMap(len);
          break;
        }
      }
    }
  }

  #view(offset: number, length: number): DataView {
    return new DataView(this.#buf.buffer, this.#buf.byteOffset + offset, length);
  }

  #emitString(len: number): void {
    const bytes = this.#buf.subarray(this.#pos, this.#pos + len);
    this.#pos += len;
    let str: string;
    try {
      str = this.#utf8Decoder.decode(bytes);
    }
    catch {
      throw this.#error("Invalid UTF-8 in MessagePack string");
    }
    this.#handler.onValue?.(new ValueStringEvent(str));
    this.#onItemCompleted();
  }

  #emitBytes(len: number): void {
    const bytes = this.#buf.slice(this.#pos, this.#pos + len);
    this.#pos += len;
    this.#handler.onValue?.(new ValueBytesEvent(bytes));
    this.#onItemCompleted();
  }

  #emitExt(extType: number, len: number): void {
    const bytes = this.#buf.slice(this.#pos, this.#pos + len);
    this.#pos += len;
    this.#handler.onValue?.(new ValueExtEvent(extType, bytes));
    this.#onItemCompleted();
  }

  #checkDepth(): void {
    if (this.#stack.length >= this.#maxDepth) {
      throw this.#error(`Maximum MessagePack nesting depth (${this.#maxDepth}) exceeded`);
    }
  }

  #startArray(len: number): void {
    this.#checkDepth();
    this.#handler.onStartArray?.(new StartArrayEvent(len));
    if (len === 0) {
      this.#handler.onEndArray?.(new EndArrayEvent());
      this.#onItemCompleted();
    }
    else {
      this.#stack.push({ kind: "array", remaining: len });
    }
  }

  #startMap(len: number): void {
    this.#checkDepth();
    this.#handler.onStartMap?.(new StartMapEvent(len));
    if (len === 0) {
      this.#handler.onEndMap?.(new EndMapEvent());
      this.#onItemCompleted();
    }
    else {
      this.#stack.push({ kind: "map", remaining: len, expectValue: false });
    }
  }

  #onItemCompleted(): void {
    while (this.#stack.length > 0) {
      const top = this.#stack[this.#stack.length - 1];
      if (top.kind === "array") {
        top.remaining -= 1;
        if (top.remaining > 0) return;
        this.#stack.pop();
        this.#handler.onEndArray?.(new EndArrayEvent());
      }
      else {
        if (!top.expectValue) {
          top.expectValue = true;
          return;
        }
        top.expectValue = false;
        top.remaining -= 1;
        if (top.remaining > 0) return;
        this.#stack.pop();
        this.#handler.onEndMap?.(new EndMapEvent());
      }
    }

    this.#documentCount += 1;
    this.#inDocument = false;
    if (!this.#skipDocument) {
      this.#handler.onEndDocument?.(new EndDocumentEvent());
    }
  }
}
