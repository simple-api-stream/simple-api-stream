import type { SimpleApiParser } from "@simple-api-stream/core";
import {
  EndArrayEvent,
  EndDocumentEvent,
  EndMapEvent,
  ErrorEvent,
  StartArrayEvent,
  StartDocumentEvent,
  StartMapEvent,
  TagEvent,
  ValueBooleanEvent,
  ValueBytesEvent,
  ValueFloatEvent,
  ValueIntegerEvent,
  ValueNullEvent,
  ValueSimpleEvent,
  ValueStringEvent,
  ValueUndefinedEvent,
} from "./event/index.js";
import type { SACBHandler } from "./interface/index.js";
import { concatBytes, decodeFloat16 } from "./utils/index.js";

/**
 * Error thrown by `BinaryToEventParser` when encountering malformed CBOR input.
 */
export class BinaryToEventParserError extends Error {
  /** Byte offset in the input stream where the error occurred. */
  offset: number;

  /**
   * @param message Human-readable error description.
   * @param offset Byte offset in the input stream where the error occurred.
   * @param options Standard `ErrorOptions` (e.g. `cause`).
   */
  constructor(message: string, offset: number, options?: ErrorOptions) {
    super(message, options);
    this.name = "BinaryToEventParserError";
    this.offset = offset;
  }
}

/**
 * Optional debug lifecycle hooks for `BinaryToEventParser`.
 */
export type BinaryToEventParserAdditionalHandler = {
  /** Called before parsing a chunk. */
  onParseBefore: (status: BinaryToEventParserStatus) => void
  /** Called after parsing a chunk. */
  onParseAfter: (status: BinaryToEventParserStatus) => void
  /** Called before each iteration of the inner parse loop. */
  onParseLoopBefore: (status: BinaryToEventParserStatus) => void
  /** Called after each iteration of the inner parse loop. */
  onParseLoopAfter: (status: BinaryToEventParserStatus) => void
};

/**
 * Configuration options for `BinaryToEventParser`.
 */
export type BinaryToEventParserOptions = {
  /** Event handler and optional debug lifecycle callbacks. */
  handler?: Partial<SACBHandler & BinaryToEventParserAdditionalHandler>
  /** When `true`, omits `startDocument` and `endDocument` events (default: `false`). */
  skipDocument?: boolean
  /** When `true`, parses concatenated CBOR documents / RFC 8742 CBOR Sequences (default: `false`). */
  multiple?: boolean
  /** Maximum container nesting depth (default: `512`). */
  maxDepth?: number
  /** When `true`, emits `ErrorEvent` instead of calling `onError` or throwing (default: `false`). */
  errorToEvent?: boolean
};

/**
 * Snapshot of `BinaryToEventParser` internal state.
 */
export interface BinaryToEventParserStatus {
  state: "idle" | "parsing" | "ended" | "error"
  offset: number
  depth: number
  documentCount: number
}

type ContainerFrame =
  | { kind: "array", remaining: number | null }
  | { kind: "map", remaining: number | null, expectValue: boolean }
  | { kind: "indefBytes", chunks: Uint8Array[] }
  | { kind: "indefString", chunks: Uint8Array[] };

const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);
const MAX_SAFE_NEG_ARG = BigInt(Number.MAX_SAFE_INTEGER - 1);

/**
 * Streaming RFC 8949 CBOR parser that converts `Uint8Array` chunks into SACB events.
 */
export class BinaryToEventParser implements SimpleApiParser<Uint8Array> {
  #handler: Partial<SACBHandler & BinaryToEventParserAdditionalHandler>;
  #skipDocument: boolean;
  #multiple: boolean;
  #maxDepth: number;
  #errorToEvent: boolean;

  #buf: Uint8Array = new Uint8Array(0);
  #pos = 0;
  #totalConsumed = 0;

  #stack: ContainerFrame[] = [];
  #pendingTags = 0;
  #inDocument = false;
  #documentCount = 0;
  #state: "idle" | "parsing" | "ended" | "error" = "idle";

  #utf8Decoder = new TextDecoder("utf-8", { fatal: true });

  /**
   * @param options Configuration options for the parser.
   */
  constructor(options: BinaryToEventParserOptions = {}) {
    this.#handler = options.handler ?? {};
    this.#skipDocument = options.skipDocument ?? false;
    this.#multiple = options.multiple ?? false;
    this.#maxDepth = options.maxDepth ?? 512;
    this.#errorToEvent = options.errorToEvent ?? false;
  }

  /**
   * Returns a snapshot of the current parser status.
   */
  get status(): BinaryToEventParserStatus {
    return {
      state: this.#state,
      offset: this.#totalConsumed + this.#pos,
      depth: this.#stack.length,
      documentCount: this.#documentCount,
    };
  }

  /**
   * Feeds a `Uint8Array` chunk of CBOR bytes into the parser.
   * @param chunk Incoming CBOR byte chunk to parse.
   */
  enqueue(chunk: Uint8Array): void {
    if (this.#state === "error" || this.#state === "ended") return;
    if (chunk.byteLength === 0) return;

    this.#appendBuffer(chunk);
    this.#state = "parsing";

    try {
      this.#handler.onParseBefore?.(this.status);
      this.#parseLoop();
      this.#handler.onParseAfter?.(this.status);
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
        throw this.#error("Unexpected end of CBOR input (truncated item)");
      }
      if (this.#stack.length > 0 || this.#pendingTags > 0) {
        throw this.#error("Unexpected end of CBOR input (unclosed container or dangling tag)");
      }
      if (!this.#multiple && this.#documentCount === 0) {
        throw this.#error("Empty CBOR input");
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

  #error(message: string): BinaryToEventParserError {
    return new BinaryToEventParserError(message, this.#totalConsumed + this.#pos);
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
      this.#handler.onParseLoopBefore?.(this.status);
      try {
        if (!this.#parseOne()) return;
      }
      finally {
        this.#handler.onParseLoopAfter?.(this.status);
      }
    }
  }

  #parseOne(): boolean {
    if (!this.#inDocument && !this.#multiple && this.#documentCount > 0) {
      throw this.#error("Unexpected trailing bytes after CBOR document");
    }

    const startPos = this.#pos;
    const initialByte = this.#buf[this.#pos];
    const majorType = initialByte >> 5;
    const ai = initialByte & 0x1f;

    // Handle break stop code (0xFF)
    if (initialByte === 0xff) {
      if (this.#pendingTags > 0) {
        throw this.#error("Unexpected break stop code after CBOR tag");
      }
      const top = this.#stack[this.#stack.length - 1];
      if (!top) {
        throw this.#error("Unexpected break stop code at top level");
      }
      this.#pos += 1;
      if (top.kind === "array" && top.remaining === null) {
        this.#stack.pop();
        this.#handler.onEndArray?.(new EndArrayEvent());
        this.#onItemCompleted();
      }
      else if (top.kind === "map" && top.remaining === null && !top.expectValue) {
        this.#stack.pop();
        this.#handler.onEndMap?.(new EndMapEvent());
        this.#onItemCompleted();
      }
      else if (top.kind === "indefBytes") {
        this.#stack.pop();
        this.#handler.onValue?.(new ValueBytesEvent(concatBytes(top.chunks)));
        this.#onItemCompleted();
      }
      else if (top.kind === "indefString") {
        this.#stack.pop();
        const merged = concatBytes(top.chunks);
        let str: string;
        try {
          str = this.#utf8Decoder.decode(merged);
        }
        catch {
          throw this.#error("Invalid UTF-8 in indefinite-length text string");
        }
        this.#handler.onValue?.(new ValueStringEvent(str));
        this.#onItemCompleted();
      }
      else {
        throw this.#error("Unexpected break stop code in definite-length container or incomplete map entry");
      }
      return true;
    }

    // Check if we are inside an indefinite byte/text string (only definite chunks of same major type allowed)
    const currentTop = this.#stack[this.#stack.length - 1];
    if (currentTop && (currentTop.kind === "indefBytes" || currentTop.kind === "indefString")) {
      const expectedMajor = currentTop.kind === "indefBytes" ? 2 : 3;
      if (majorType !== expectedMajor || ai === 31) {
        throw this.#error("Invalid chunk inside indefinite-length string");
      }
    }

    // Start document if needed
    if (!this.#inDocument) {
      this.#inDocument = true;
      if (!this.#skipDocument) {
        this.#handler.onStartDocument?.(new StartDocumentEvent());
      }
    }

    // Major Type 7 (float / simple)
    if (majorType === 7) {
      if (!this.#parseMajor7(ai, startPos)) {
        this.#pos = startPos;
        return false;
      }
      return true;
    }

    // Indefinite length for Major Types 2, 3, 4, 5
    if (ai === 31) {
      if (majorType === 0 || majorType === 1 || majorType === 6) {
        throw this.#error(`Indefinite length not allowed for major type ${majorType}`);
      }
      this.#pos += 1;
      this.#checkDepth();
      if (majorType === 2) {
        this.#pendingTags = 0;
        this.#stack.push({ kind: "indefBytes", chunks: [] });
      }
      else if (majorType === 3) {
        this.#pendingTags = 0;
        this.#stack.push({ kind: "indefString", chunks: [] });
      }
      else if (majorType === 4) {
        this.#pendingTags = 0;
        this.#stack.push({ kind: "array", remaining: null });
        this.#handler.onStartArray?.(new StartArrayEvent(undefined, true));
      }
      else {
        this.#pendingTags = 0;
        this.#stack.push({ kind: "map", remaining: null, expectValue: false });
        this.#handler.onStartMap?.(new StartMapEvent(undefined, true));
      }
      return true;
    }

    // Read unsigned integer argument for Major Types 0..6
    const arg = this.#readArgument(ai);
    if (arg === null) {
      this.#pos = startPos;
      return false;
    }

    if (majorType === 0) {
      this.#pendingTags = 0;
      const val = typeof arg === "bigint" && arg <= MAX_SAFE_BIGINT ? Number(arg) : arg;
      this.#handler.onValue?.(new ValueIntegerEvent(val));
      this.#onItemCompleted();
    }
    else if (majorType === 1) {
      this.#pendingTags = 0;
      const val = typeof arg === "number"
        ? -1 - arg
        : arg <= MAX_SAFE_NEG_ARG
          ? -1 - Number(arg)
          : -1n - arg;
      this.#handler.onValue?.(new ValueIntegerEvent(val));
      this.#onItemCompleted();
    }
    else if (majorType === 2) {
      const len = this.#toSafeLength(arg);
      if (this.#buf.byteLength - this.#pos < len) {
        this.#pos = startPos;
        return false;
      }
      const bytes = this.#buf.slice(this.#pos, this.#pos + len);
      this.#pos += len;

      if (currentTop?.kind === "indefBytes") {
        currentTop.chunks.push(bytes);
      }
      else {
        this.#pendingTags = 0;
        this.#handler.onValue?.(new ValueBytesEvent(bytes));
        this.#onItemCompleted();
      }
    }
    else if (majorType === 3) {
      const len = this.#toSafeLength(arg);
      if (this.#buf.byteLength - this.#pos < len) {
        this.#pos = startPos;
        return false;
      }
      const bytes = this.#buf.subarray(this.#pos, this.#pos + len);
      this.#pos += len;

      if (currentTop?.kind === "indefString") {
        currentTop.chunks.push(bytes.slice());
      }
      else {
        let str: string;
        try {
          str = this.#utf8Decoder.decode(bytes);
        }
        catch {
          throw this.#error("Invalid UTF-8 in text string");
        }
        this.#pendingTags = 0;
        this.#handler.onValue?.(new ValueStringEvent(str));
        this.#onItemCompleted();
      }
    }
    else if (majorType === 4) {
      const len = this.#toSafeLength(arg);
      this.#pendingTags = 0;
      this.#checkDepth();
      this.#handler.onStartArray?.(new StartArrayEvent(len, false));
      if (len === 0) {
        this.#handler.onEndArray?.(new EndArrayEvent());
        this.#onItemCompleted();
      }
      else {
        this.#stack.push({ kind: "array", remaining: len });
      }
    }
    else if (majorType === 5) {
      const len = this.#toSafeLength(arg);
      this.#pendingTags = 0;
      this.#checkDepth();
      this.#handler.onStartMap?.(new StartMapEvent(len, false));
      if (len === 0) {
        this.#handler.onEndMap?.(new EndMapEvent());
        this.#onItemCompleted();
      }
      else {
        this.#stack.push({ kind: "map", remaining: len, expectValue: false });
      }
    }
    else {
      // majorType === 6 (Tag)
      const tag = typeof arg === "bigint" && arg <= MAX_SAFE_BIGINT ? Number(arg) : arg;
      this.#pendingTags += 1;
      this.#handler.onTag?.(new TagEvent(tag));
    }
    return true;
  }

  #parseMajor7(ai: number, startPos: number): boolean {
    if (ai < 20) {
      this.#pos += 1;
      this.#pendingTags = 0;
      this.#handler.onValue?.(new ValueSimpleEvent(ai));
      this.#onItemCompleted();
      return true;
    }
    if (ai === 20) {
      this.#pos += 1;
      this.#pendingTags = 0;
      this.#handler.onValue?.(new ValueBooleanEvent(false));
      this.#onItemCompleted();
      return true;
    }
    if (ai === 21) {
      this.#pos += 1;
      this.#pendingTags = 0;
      this.#handler.onValue?.(new ValueBooleanEvent(true));
      this.#onItemCompleted();
      return true;
    }
    if (ai === 22) {
      this.#pos += 1;
      this.#pendingTags = 0;
      this.#handler.onValue?.(new ValueNullEvent());
      this.#onItemCompleted();
      return true;
    }
    if (ai === 23) {
      this.#pos += 1;
      this.#pendingTags = 0;
      this.#handler.onValue?.(new ValueUndefinedEvent());
      this.#onItemCompleted();
      return true;
    }
    if (ai === 24) {
      if (this.#buf.byteLength - startPos < 2) return false;
      const simple = this.#buf[startPos + 1];
      if (simple < 32) {
        throw this.#error(`Invalid 1-byte CBOR simple value: ${simple} (must be >= 32)`);
      }
      this.#pos = startPos + 2;
      this.#pendingTags = 0;
      this.#handler.onValue?.(new ValueSimpleEvent(simple));
      this.#onItemCompleted();
      return true;
    }
    if (ai === 25) {
      if (this.#buf.byteLength - startPos < 3) return false;
      const bits = (this.#buf[startPos + 1] << 8) | this.#buf[startPos + 2];
      this.#pos = startPos + 3;
      this.#pendingTags = 0;
      this.#handler.onValue?.(new ValueFloatEvent(decodeFloat16(bits), 16));
      this.#onItemCompleted();
      return true;
    }
    if (ai === 26) {
      if (this.#buf.byteLength - startPos < 5) return false;
      const view = new DataView(this.#buf.buffer, this.#buf.byteOffset + startPos + 1, 4);
      const val = view.getFloat32(0, false);
      this.#pos = startPos + 5;
      this.#pendingTags = 0;
      this.#handler.onValue?.(new ValueFloatEvent(val, 32));
      this.#onItemCompleted();
      return true;
    }
    if (ai === 27) {
      if (this.#buf.byteLength - startPos < 9) return false;
      const view = new DataView(this.#buf.buffer, this.#buf.byteOffset + startPos + 1, 8);
      const val = view.getFloat64(0, false);
      this.#pos = startPos + 9;
      this.#pendingTags = 0;
      this.#handler.onValue?.(new ValueFloatEvent(val, 64));
      this.#onItemCompleted();
      return true;
    }
    throw this.#error(`Invalid CBOR additional information ${ai} for major type 7`);
  }

  #readArgument(ai: number): number | bigint | null {
    if (ai < 24) {
      this.#pos += 1;
      return ai;
    }
    if (ai === 24) {
      if (this.#buf.byteLength - this.#pos < 2) return null;
      const val = this.#buf[this.#pos + 1];
      this.#pos += 2;
      return val;
    }
    if (ai === 25) {
      if (this.#buf.byteLength - this.#pos < 3) return null;
      const val = (this.#buf[this.#pos + 1] << 8) | this.#buf[this.#pos + 2];
      this.#pos += 3;
      return val;
    }
    if (ai === 26) {
      if (this.#buf.byteLength - this.#pos < 5) return null;
      const view = new DataView(this.#buf.buffer, this.#buf.byteOffset + this.#pos + 1, 4);
      const val = view.getUint32(0, false);
      this.#pos += 5;
      return val;
    }
    if (ai === 27) {
      if (this.#buf.byteLength - this.#pos < 9) return null;
      const view = new DataView(this.#buf.buffer, this.#buf.byteOffset + this.#pos + 1, 8);
      const val = view.getBigUint64(0, false);
      this.#pos += 9;
      return val;
    }
    throw this.#error(`Invalid CBOR additional information: ${ai}`);
  }

  #toSafeLength(arg: number | bigint): number {
    if (typeof arg === "bigint") {
      if (arg > MAX_SAFE_BIGINT) {
        throw this.#error(`CBOR length exceeds MAX_SAFE_INTEGER: ${arg.toString()}`);
      }
      return Number(arg);
    }
    return arg;
  }

  #checkDepth(): void {
    if (this.#stack.length >= this.#maxDepth) {
      throw this.#error(`Maximum CBOR nesting depth (${this.#maxDepth}) exceeded`);
    }
  }

  #onItemCompleted(): void {
    while (this.#stack.length > 0) {
      const top = this.#stack[this.#stack.length - 1];
      if (top.kind === "array") {
        if (top.remaining === null) return;
        top.remaining -= 1;
        if (top.remaining > 0) return;
        this.#stack.pop();
        this.#handler.onEndArray?.(new EndArrayEvent());
      }
      else {
        // top.kind === "map" (indefinite byte/text strings never call #onItemCompleted while on stack)
        const mapFrame = top as Extract<ContainerFrame, { kind: "map" }>;
        if (!mapFrame.expectValue) {
          mapFrame.expectValue = true;
          return;
        }
        mapFrame.expectValue = false;
        if (mapFrame.remaining === null) return;
        mapFrame.remaining -= 1;
        if (mapFrame.remaining > 0) return;
        this.#stack.pop();
        this.#handler.onEndMap?.(new EndMapEvent());
      }
    }

    // Completed top-level document
    this.#documentCount += 1;
    this.#inDocument = false;
    if (!this.#skipDocument) {
      this.#handler.onEndDocument?.(new EndDocumentEvent());
    }
  }
}
