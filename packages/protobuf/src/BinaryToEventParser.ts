import {
  EndDocumentEvent,
  EndGroupEvent,
  EndMessageEvent,
  FieldFixed32Event,
  FieldFixed64Event,
  FieldLengthDelimitedEvent,
  FieldVarintEvent,
  StartDocumentEvent,
  StartGroupEvent,
  StartMessageEvent,
} from "./event/index.js";
import type { SAPBEventInterface } from "./event-interface/index.js";
import { PROTOBUF_WIRE_TYPE } from "./wire.js";

/**
 * Error thrown by `BinaryToEventParser` when invalid or truncated Protobuf wire-format data is encountered.
 */
export class BinaryToEventParserError extends Error {
  /**
   * Creates a new `BinaryToEventParserError`.
   *
   * @param message Human-readable description of the Protobuf parse error.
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
  /**
   * When `true`, parses a stream of length-prefixed (varint-delimited) Protobuf messages
   * (standard `writeDelimitedTo` / `parseDelimitedFrom` format; default: `false`).
   */
  delimited?: boolean
  /** Maximum nested group depth (default: `128`). */
  maxGroupDepth?: number
};

type State =
  | { kind: "delimited-len" }
  | { kind: "tag" }
  | { kind: "varint", fieldNumber: number }
  | { kind: "fixed64", fieldNumber: number }
  | { kind: "fixed32", fieldNumber: number }
  | { kind: "len-size", fieldNumber: number }
  | { kind: "len-bytes", fieldNumber: number, length: number };

/**
 * Incremental streaming Protocol Buffers wire-format parser that emits SAPB events chunk by chunk.
 */
export class BinaryToEventParser {
  readonly #delimited: boolean;
  readonly #maxGroupDepth: number;
  readonly #onEvent: (event: SAPBEventInterface) => void;

  #buf: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(0));
  #offset = 0;
  #absOffset = 0;
  #state: State;
  #startedSingle = false;
  #messageEndOffset: number | null = null;
  #groupStack: number[] = [];

  /**
   * Creates a new `BinaryToEventParser`.
   *
   * @param onEvent Callback invoked for each parsed SAPB event.
   * @param options Optional parser configuration.
   */
  constructor(onEvent: (event: SAPBEventInterface) => void, options?: BinaryToEventParserOptions) {
    this.#onEvent = onEvent;
    this.#delimited = options?.delimited ?? false;
    this.#maxGroupDepth = options?.maxGroupDepth ?? 128;
    this.#state = this.#delimited ? { kind: "delimited-len" } : { kind: "tag" };
  }

  /**
   * Feeds a chunk of Protobuf wire-format bytes into the incremental parser.
   *
   * @param chunk Incoming byte chunk to parse.
   */
  write(chunk: Uint8Array): void {
    if (chunk.byteLength === 0) return;
    if (!this.#delimited && !this.#startedSingle) {
      this.#startedSingle = true;
      this.#onEvent(new StartDocumentEvent());
      this.#onEvent(new StartMessageEvent());
    }
    this.#append(chunk);
    this.#drain();
  }

  end(): void {
    if (this.#delimited) {
      if (this.#state.kind !== "delimited-len" || this.#available() > 0) {
        throw new BinaryToEventParserError("Unexpected end of delimited Protobuf stream");
      }
      return;
    }

    if (!this.#startedSingle) {
      this.#startedSingle = true;
      this.#onEvent(new StartDocumentEvent());
      this.#onEvent(new StartMessageEvent());
    }
    if (this.#state.kind !== "tag" || this.#available() > 0) {
      throw new BinaryToEventParserError("Unexpected end of Protobuf message");
    }
    if (this.#groupStack.length > 0) {
      throw new BinaryToEventParserError("Unclosed Protobuf group at end of message");
    }
    this.#onEvent(new EndMessageEvent());
    this.#onEvent(new EndDocumentEvent());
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

  #tryReadVarint(): bigint | null {
    let result = 0n;
    let shift = 0n;
    let pos = this.#offset;
    let count = 0;

    while (pos < this.#buf.byteLength) {
      if (count >= 10) {
        throw new BinaryToEventParserError("Protobuf varint exceeds 10 bytes");
      }
      const b = this.#buf[pos++];
      result |= BigInt(b & 0x7f) << shift;
      count++;
      if ((b & 0x80) === 0) {
        const consumed = pos - this.#offset;
        this.#offset = pos;
        this.#absOffset += consumed;
        return BigInt.asUintN(64, result);
      }
      shift += 7n;
    }
    return null;
  }

  #readBytes(n: number): Uint8Array<ArrayBuffer> {
    const slice = new Uint8Array(new ArrayBuffer(n));
    slice.set(this.#buf.subarray(this.#offset, this.#offset + n));
    this.#offset += n;
    this.#absOffset += n;
    return slice;
  }

  #checkDelimitedBoundary(): boolean {
    if (this.#messageEndOffset === null) return false;
    if (this.#absOffset > this.#messageEndOffset) {
      throw new BinaryToEventParserError("Protobuf field exceeds delimited message boundary");
    }
    if (this.#absOffset === this.#messageEndOffset) {
      if (this.#groupStack.length > 0) {
        throw new BinaryToEventParserError("Unclosed Protobuf group at end of delimited message");
      }
      this.#messageEndOffset = null;
      this.#onEvent(new EndMessageEvent());
      this.#onEvent(new EndDocumentEvent());
      this.#state = { kind: "delimited-len" };
      return true;
    }
    return false;
  }

  #drain(): void {
    for (;;) {
      const state = this.#state;

      if (state.kind === "delimited-len") {
        const lenBig = this.#tryReadVarint();
        if (lenBig === null) break;
        const len = Number(lenBig);
        if (!Number.isSafeInteger(len) || len < 0) {
          throw new BinaryToEventParserError(`Invalid delimited message length: ${lenBig}`);
        }
        this.#onEvent(new StartDocumentEvent());
        this.#onEvent(new StartMessageEvent());
        if (len === 0) {
          this.#onEvent(new EndMessageEvent());
          this.#onEvent(new EndDocumentEvent());
          continue;
        }
        this.#messageEndOffset = this.#absOffset + len;
        this.#state = { kind: "tag" };
        continue;
      }

      if (state.kind === "tag") {
        if (this.#checkDelimitedBoundary()) continue;
        const tag = this.#tryReadVarint();
        if (tag === null) break;
        if (this.#messageEndOffset !== null && this.#absOffset > this.#messageEndOffset) {
          throw new BinaryToEventParserError("Protobuf field exceeds delimited message boundary");
        }

        const wireType = Number(tag & 0x07n);
        const fieldNumber = Number(tag >> 3n);
        if (fieldNumber < 1 || fieldNumber > 536870911) {
          throw new BinaryToEventParserError(`Invalid Protobuf field number: ${fieldNumber}`);
        }

        switch (wireType) {
          case PROTOBUF_WIRE_TYPE.VARINT:
            this.#state = { kind: "varint", fieldNumber };
            break;
          case PROTOBUF_WIRE_TYPE.I64:
            this.#state = { kind: "fixed64", fieldNumber };
            break;
          case PROTOBUF_WIRE_TYPE.LEN:
            this.#state = { kind: "len-size", fieldNumber };
            break;
          case PROTOBUF_WIRE_TYPE.SGROUP:
            if (this.#groupStack.length >= this.#maxGroupDepth) {
              throw new BinaryToEventParserError(`Maximum Protobuf group depth (${this.#maxGroupDepth}) exceeded`);
            }
            this.#groupStack.push(fieldNumber);
            this.#onEvent(new StartGroupEvent(fieldNumber));
            this.#state = { kind: "tag" };
            break;
          case PROTOBUF_WIRE_TYPE.EGROUP: {
            const expected = this.#groupStack.pop();
            if (expected !== fieldNumber) {
              throw new BinaryToEventParserError(
                `Mismatched Protobuf endGroup: expected ${expected ?? "none"}, got ${fieldNumber}`,
              );
            }
            this.#onEvent(new EndGroupEvent(fieldNumber));
            this.#state = { kind: "tag" };
            break;
          }
          case PROTOBUF_WIRE_TYPE.I32:
            this.#state = { kind: "fixed32", fieldNumber };
            break;
          default:
            throw new BinaryToEventParserError(`Unsupported Protobuf wire type: ${wireType}`);
        }
        continue;
      }

      if (state.kind === "varint") {
        const val = this.#tryReadVarint();
        if (val === null) break;
        this.#onEvent(new FieldVarintEvent(state.fieldNumber, val));
        this.#state = { kind: "tag" };
        this.#checkDelimitedBoundary();
        continue;
      }

      if (state.kind === "fixed64") {
        if (this.#available() < 8) break;
        const bytes = this.#readBytes(8);
        this.#onEvent(new FieldFixed64Event(state.fieldNumber, bytes));
        this.#state = { kind: "tag" };
        this.#checkDelimitedBoundary();
        continue;
      }

      if (state.kind === "fixed32") {
        if (this.#available() < 4) break;
        const bytes = this.#readBytes(4);
        this.#onEvent(new FieldFixed32Event(state.fieldNumber, bytes));
        this.#state = { kind: "tag" };
        this.#checkDelimitedBoundary();
        continue;
      }

      if (state.kind === "len-size") {
        const lenBig = this.#tryReadVarint();
        if (lenBig === null) break;
        const length = Number(lenBig);
        if (!Number.isSafeInteger(length) || length < 0) {
          throw new BinaryToEventParserError(`Invalid Protobuf length-delimited size: ${lenBig}`);
        }
        this.#state = { kind: "len-bytes", fieldNumber: state.fieldNumber, length };
        continue;
      }

      // len-bytes
      if (this.#available() < state.length) break;
      const bytes = this.#readBytes(state.length);
      this.#onEvent(new FieldLengthDelimitedEvent(state.fieldNumber, bytes));
      this.#state = { kind: "tag" };
      this.#checkDelimitedBoundary();
    }

    this.#compact();
  }
}
