import {
  CommentEvent,
  EndDocumentEvent,
  SSEMessageEvent,
  StartDocumentEvent,
} from "./event/index.js";
import type { SSEEventInterface, SSEMessage } from "./event-interface/index.js";
import type { SSEResolver } from "./interface/index.js";

/**
 * A `ReadableStream` that allows programmatic emission of SSE events via `SSEResolver` methods
 * (supports both callback and `using` imperative styles).
 */
export class ResolveToEventReadableStream
  extends ReadableStream<SSEEventInterface>
  implements SSEResolver, Disposable {
  #controller: ReadableStreamDefaultController<SSEEventInterface>;
  #closed = false;

  constructor(resolver?: (resolve: SSEResolver) => void | Promise<void>) {
    let controller_!: ReadableStreamDefaultController<SSEEventInterface>;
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

  message(message: SSEMessage | string): void {
    const msg: SSEMessage = typeof message === "string" ? { data: message } : message;
    this.#controller.enqueue(new SSEMessageEvent(msg));
  }

  comment(comment: string): void {
    this.#controller.enqueue(new CommentEvent(comment));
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
