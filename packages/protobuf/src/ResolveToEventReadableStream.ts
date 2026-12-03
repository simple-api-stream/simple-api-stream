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
import type { SAPBResolver } from "./interface/index.js";

const textEncoder = new TextEncoder();

/**
 * A `ReadableStream` that allows programmatic emission of SAPB wire-format events
 * via `SAPBResolver` methods (supports both callback and `using` imperative styles).
 */
export class ResolveToEventReadableStream
  extends ReadableStream<SAPBEventInterface>
  implements SAPBResolver, Disposable {
  #controller: ReadableStreamDefaultController<SAPBEventInterface>;
  #closed = false;

  /**
   * Creates a new `ResolveToEventReadableStream`.
   *
   * @param resolver Optional callback invoked with this resolver to emit events and auto-close the stream.
   */
  constructor(resolver?: (resolve: SAPBResolver) => void | Promise<void>) {
    let controller_!: ReadableStreamDefaultController<SAPBEventInterface>;
    super({
      start: (controller) => {
        controller_ = controller;
      },
      cancel: () => {
        this.#closed = true;
      },
    });
    this.#controller = controller_;

    if (resolver) {
      Promise.resolve()
        .then(() => resolver(this))
        .then(
          () => {
            this.close();
          },
          (err) => {
            if (!this.#closed) {
              this.#closed = true;
              this.#controller.error(err);
            }
          },
        );
    }
  }

  startDocument(): void {
    this.#controller.enqueue(new StartDocumentEvent());
  }

  endDocument(): void {
    this.#controller.enqueue(new EndDocumentEvent());
  }

  startMessage(): void {
    this.#controller.enqueue(new StartMessageEvent());
  }

  endMessage(): void {
    this.#controller.enqueue(new EndMessageEvent());
  }

  /**
   * Emits a varint field event (wire type 0).
   *
   * @param fieldNumber Protobuf field number.
   * @param value Unsigned 64-bit integer value.
   */
  fieldVarint(fieldNumber: number, value: bigint | number): void {
    this.#controller.enqueue(new FieldVarintEvent(fieldNumber, typeof value === "bigint" ? value : BigInt(value)));
  }

  /**
   * Emits a 64-bit fixed-width field event (wire type 1).
   *
   * @param fieldNumber Protobuf field number.
   * @param value 8-byte little-endian payload.
   */
  fieldFixed64(fieldNumber: number, value: Uint8Array): void {
    this.#controller.enqueue(new FieldFixed64Event(fieldNumber, value));
  }

  /**
   * Emits a length-delimited field event (wire type 2).
   *
   * @param fieldNumber Protobuf field number.
   * @param value Raw bytes or UTF-8 string payload.
   */
  fieldLengthDelimited(fieldNumber: number, value: Uint8Array | string): void {
    const bytes = typeof value === "string" ? textEncoder.encode(value) : value;
    this.#controller.enqueue(new FieldLengthDelimitedEvent(fieldNumber, bytes));
  }

  /**
   * Emits a 32-bit fixed-width field event (wire type 5).
   *
   * @param fieldNumber Protobuf field number.
   * @param value 4-byte little-endian payload.
   */
  fieldFixed32(fieldNumber: number, value: Uint8Array): void {
    this.#controller.enqueue(new FieldFixed32Event(fieldNumber, value));
  }

  /**
   * Emits a deprecated group start event (wire type 3).
   *
   * @param fieldNumber Protobuf field number of the group.
   */
  startGroup(fieldNumber: number): void {
    this.#controller.enqueue(new StartGroupEvent(fieldNumber));
  }

  /**
   * Emits a deprecated group end event (wire type 4).
   *
   * @param fieldNumber Protobuf field number of the group.
   */
  endGroup(fieldNumber: number): void {
    this.#controller.enqueue(new EndGroupEvent(fieldNumber));
  }

  close(): void {
    if (this.#closed) return;
    this.#closed = true;
    this.#controller.close();
  }

  [Symbol.dispose](): void {
    this.close();
  }
}
