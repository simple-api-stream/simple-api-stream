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

  fieldVarint(fieldNumber: number, value: bigint | number): void {
    this.#controller.enqueue(new FieldVarintEvent(fieldNumber, typeof value === "bigint" ? value : BigInt(value)));
  }

  fieldFixed64(fieldNumber: number, value: Uint8Array): void {
    this.#controller.enqueue(new FieldFixed64Event(fieldNumber, value));
  }

  fieldLengthDelimited(fieldNumber: number, value: Uint8Array | string): void {
    const bytes = typeof value === "string" ? textEncoder.encode(value) : value;
    this.#controller.enqueue(new FieldLengthDelimitedEvent(fieldNumber, bytes));
  }

  fieldFixed32(fieldNumber: number, value: Uint8Array): void {
    this.#controller.enqueue(new FieldFixed32Event(fieldNumber, value));
  }

  startGroup(fieldNumber: number): void {
    this.#controller.enqueue(new StartGroupEvent(fieldNumber));
  }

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
