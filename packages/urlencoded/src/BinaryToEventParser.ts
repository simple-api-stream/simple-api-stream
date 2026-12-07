import {
  EndDocumentEvent,
  EntryEvent,
  StartDocumentEvent,
} from "./event/index.js";
import type { SAUEventInterface } from "./event-interface/index.js";

/**
 * Error thrown by `BinaryToEventParser` when invalid percent-encoding, invalid text encoding (with `fatal: true`),
 * or configured resource limits (`maxEntries`, `maxKeyBytes`, `maxValueBytes`) are violated.
 */
export class BinaryToEventParserError extends Error {
  /**
   * Creates a new `BinaryToEventParserError`.
   *
   * @param message Human-readable description of the parse error.
   * @param options Standard `ErrorOptions` (such as `cause`).
   */
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "BinaryToEventParserError";
  }
}

/**
 * Configuration options for `BinaryToEventParser` / `BinaryToEventTransformStream` / `BinaryToEventWritableStream`.
 */
export type BinaryToEventParserOptions = {
  /** Do not emit `startDocument` / `endDocument` events (default: `false`). */
  skipDocument?: boolean
  /**
   * Character encoding passed to `TextDecoder` when decoding percent-decoded key and value bytes
   * (default: `"utf-8"`).
   */
  encoding?: string
  /** Options forwarded to `TextDecoder` (e.g. `{ fatal: true }`). */
  decoder?: TextDecoderOptions
  /**
   * Decode `+` (`0x2B`) as ASCII space (`0x20`) per the WHATWG `application/x-www-form-urlencoded` specification
   * (default: `true`). Set to `false` to preserve literal `+`.
   */
  plusAsSpace?: boolean
  /**
   * When `true`, throws `BinaryToEventParserError` on malformed or truncated `%XX` sequences.
   * When `false` (default, WHATWG-compliant), preserves malformed `%` sequences literally.
   */
  strict?: boolean
  /**
   * When `true`, strips a single leading `?` (`0x3F`) byte at the very beginning of the stream
   * (convenient for query strings such as `URL.search`; default: `false`).
   */
  stripLeadingQuestionMark?: boolean
  /** Maximum number of entries allowed before throwing `BinaryToEventParserError` (default: unlimited). */
  maxEntries?: number
  /** Maximum decoded byte length per key before throwing `BinaryToEventParserError` (default: unlimited). */
  maxKeyBytes?: number
  /** Maximum decoded byte length per value before throwing `BinaryToEventParserError` (default: unlimited). */
  maxValueBytes?: number
};

function hexValue(b: number): number {
  if (b >= 0x30 && b <= 0x39) return b - 0x30;
  if (b >= 0x41 && b <= 0x46) return b - 0x37;
  if (b >= 0x61 && b <= 0x66) return b - 0x57;
  return -1;
}

class ByteBuffer {
  #buf = new Uint8Array(64);
  #len = 0;

  get length(): number {
    return this.#len;
  }

  push(byte: number): void {
    if (this.#len === this.#buf.byteLength) {
      const next = new Uint8Array(this.#buf.byteLength * 2);
      next.set(this.#buf);
      this.#buf = next;
    }
    this.#buf[this.#len++] = byte;
  }

  subarray(): Uint8Array {
    return this.#buf.subarray(0, this.#len);
  }

  reset(): void {
    this.#len = 0;
  }
}

/**
 * Incremental streaming `application/x-www-form-urlencoded` byte parser compliant with the WHATWG URL Standard.
 */
export class BinaryToEventParser {
  readonly #onEvent: (event: SAUEventInterface) => void;
  readonly #skipDocument: boolean;
  readonly #plusAsSpace: boolean;
  readonly #strict: boolean;
  readonly #stripLeadingQuestionMark: boolean;
  readonly #maxEntries: number;
  readonly #maxKeyBytes: number;
  readonly #maxValueBytes: number;
  readonly #textDecoder: TextDecoder;

  #started = false;
  #seenAnyByte = false;
  #inEntry = false;
  #inValue = false;
  #pendingPercent: 0 | 1 | 2 = 0;
  #pendingHexNibble = 0;
  #pendingHexByte = 0;
  #entryCount = 0;
  readonly #keyBuf = new ByteBuffer();
  readonly #valueBuf = new ByteBuffer();

  /**
   * Creates a new `BinaryToEventParser`.
   *
   * @param onEvent Callback invoked for each parsed SAU event.
   * @param options Optional parser configuration.
   */
  constructor(onEvent: (event: SAUEventInterface) => void, options?: BinaryToEventParserOptions) {
    this.#onEvent = onEvent;
    this.#skipDocument = options?.skipDocument ?? false;
    this.#plusAsSpace = options?.plusAsSpace ?? true;
    this.#strict = options?.strict ?? false;
    this.#stripLeadingQuestionMark = options?.stripLeadingQuestionMark ?? false;
    this.#maxEntries = options?.maxEntries ?? Number.POSITIVE_INFINITY;
    this.#maxKeyBytes = options?.maxKeyBytes ?? Number.POSITIVE_INFINITY;
    this.#maxValueBytes = options?.maxValueBytes ?? Number.POSITIVE_INFINITY;
    this.#textDecoder = new TextDecoder(options?.encoding ?? "utf-8", options?.decoder);
  }

  /**
   * Feeds a chunk of `application/x-www-form-urlencoded` bytes into the incremental parser.
   *
   * @param chunk Incoming byte chunk to parse.
   */
  write(chunk: Uint8Array): void {
    if (chunk.byteLength === 0) return;
    if (!this.#started) {
      this.#started = true;
      if (!this.#skipDocument) {
        this.#onEvent(new StartDocumentEvent());
      }
    }
    for (let i = 0; i < chunk.byteLength; i++) {
      this.#processByte(chunk[i]);
    }
  }

  /**
   * Signals the end of the input byte stream, flushing any pending entry and closing the document.
   */
  end(): void {
    if (!this.#started) {
      this.#started = true;
      if (!this.#skipDocument) {
        this.#onEvent(new StartDocumentEvent());
      }
    }
    this.#flushPendingPercent();
    if (this.#inEntry) {
      this.#emitEntry();
    }
    if (!this.#skipDocument) {
      this.#onEvent(new EndDocumentEvent());
    }
  }

  #pushDecodedByte(b: number): void {
    if (!this.#inValue) {
      if (this.#keyBuf.length >= this.#maxKeyBytes) {
        throw new BinaryToEventParserError(`URL-encoded key exceeds maxKeyBytes (${this.#maxKeyBytes})`);
      }
      this.#keyBuf.push(b);
    }
    else {
      if (this.#valueBuf.length >= this.#maxValueBytes) {
        throw new BinaryToEventParserError(`URL-encoded value exceeds maxValueBytes (${this.#maxValueBytes})`);
      }
      this.#valueBuf.push(b);
    }
  }

  #flushPendingPercent(): void {
    if (this.#pendingPercent === 0) return;
    if (this.#strict) {
      throw new BinaryToEventParserError("Truncated percent-encoding sequence");
    }
    this.#pushDecodedByte(0x25);
    if (this.#pendingPercent === 2) {
      this.#pushDecodedByte(this.#pendingHexByte);
    }
    this.#pendingPercent = 0;
  }

  #processByte(b: number): void {
    if (!this.#seenAnyByte) {
      this.#seenAnyByte = true;
      if (this.#stripLeadingQuestionMark && b === 0x3f) {
        return;
      }
    }

    // '&' entry separator
    if (b === 0x26) {
      this.#flushPendingPercent();
      if (this.#inEntry) {
        this.#emitEntry();
      }
      return;
    }

    // First '=' separates key and value
    if (b === 0x3d && !this.#inValue) {
      this.#flushPendingPercent();
      this.#inEntry = true;
      this.#inValue = true;
      return;
    }

    this.#inEntry = true;

    if (this.#pendingPercent === 1) {
      const nibble = hexValue(b);
      if (nibble >= 0) {
        this.#pendingPercent = 2;
        this.#pendingHexNibble = nibble;
        this.#pendingHexByte = b;
        return;
      }
      if (this.#strict) {
        throw new BinaryToEventParserError(`Invalid percent-encoding byte: 0x${b.toString(16).padStart(2, "0")}`);
      }
      this.#pushDecodedByte(0x25);
      this.#pendingPercent = 0;
    }
    else if (this.#pendingPercent === 2) {
      const nibble = hexValue(b);
      if (nibble >= 0) {
        this.#pendingPercent = 0;
        this.#pushDecodedByte((this.#pendingHexNibble << 4) | nibble);
        return;
      }
      if (this.#strict) {
        throw new BinaryToEventParserError(`Invalid percent-encoding byte: 0x${b.toString(16).padStart(2, "0")}`);
      }
      this.#pushDecodedByte(0x25);
      this.#pushDecodedByte(this.#pendingHexByte);
      this.#pendingPercent = 0;
    }

    if (b === 0x25) {
      this.#pendingPercent = 1;
      return;
    }

    if (b === 0x2b && this.#plusAsSpace) {
      this.#pushDecodedByte(0x20);
      return;
    }

    this.#pushDecodedByte(b);
  }

  #decodeField(bytes: Uint8Array): string {
    try {
      return this.#textDecoder.decode(bytes);
    }
    catch (err: unknown) {
      throw new BinaryToEventParserError("Failed to decode URL-encoded bytes", { cause: err });
    }
  }

  #emitEntry(): void {
    this.#entryCount += 1;
    if (this.#entryCount > this.#maxEntries) {
      throw new BinaryToEventParserError(`URL-encoded entry count exceeds maxEntries (${this.#maxEntries})`);
    }
    const key = this.#decodeField(this.#keyBuf.subarray());
    const value = this.#inValue ? this.#decodeField(this.#valueBuf.subarray()) : "";
    const hasValue = this.#inValue;
    this.#inEntry = false;
    this.#inValue = false;
    this.#keyBuf.reset();
    this.#valueBuf.reset();
    this.#onEvent(new EntryEvent(key, value, hasValue));
  }
}
