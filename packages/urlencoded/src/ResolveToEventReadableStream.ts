import {
  EndDocumentEvent,
  EntryEvent,
  StartDocumentEvent,
} from "./event/index.js";
import type { SAUEventInterface } from "./event-interface/index.js";
import type { SAUResolver } from "./interface/index.js";

/**
 * A `ReadableStream` that allows programmatic emission of SAU (`application/x-www-form-urlencoded`) events
 * via `SAUResolver` methods (supports both callback and `using` imperative styles).
 */
export class ResolveToEventReadableStream
  extends ReadableStream<SAUEventInterface>
  implements SAUResolver, Disposable {
  #controller: ReadableStreamDefaultController<SAUEventInterface>;
  #closed = false;

  /**
   * Creates a new `ResolveToEventReadableStream`.
   *
   * @param resolver Optional callback invoked with this resolver to emit events and auto-close the stream.
   */
  constructor(resolver?: (resolve: SAUResolver) => void | Promise<void>) {
    let controller_!: ReadableStreamDefaultController<SAUEventInterface>;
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

  /**
   * Emits a URL-encoded entry event.
   *
   * @param key Entry key name.
   * @param value Entry value (default: `""`).
   * @param hasValue Whether an explicit `=` delimiter is present (default: `true` when `value` is provided, `false` when `value` is omitted).
   */
  entry(key: string, value?: string, hasValue?: boolean): void {
    const resolvedHasValue = hasValue ?? (value !== undefined);
    this.#controller.enqueue(new EntryEvent(key, value ?? "", resolvedHasValue));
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
