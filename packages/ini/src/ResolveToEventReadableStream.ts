import {
  CommentEvent,
  EndDocumentEvent,
  EntryEvent,
  SectionEvent,
  StartDocumentEvent,
} from "./event/index.js";
import type { SAIEventInterface } from "./event-interface/index.js";
import type { SAIResolver } from "./interface/index.js";

/**
 * A `ReadableStream` that allows programmatic emission of SAI events via `SAIResolver` methods.
 */
export class ResolveToEventReadableStream extends ReadableStream<SAIEventInterface> implements SAIResolver {
  #controller: ReadableStreamDefaultController<SAIEventInterface>;
  #closed = false;

  /**
   * Creates a new `ResolveToEventReadableStream`.
   * @param resolver Optional callback invoked with this `SAIResolver` to emit events before closing the stream.
   */
  constructor(resolver?: (resolve: SAIResolver) => void | Promise<void>) {
    let controller_!: ReadableStreamDefaultController<SAIEventInterface>;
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
      Promise.resolve(resolver(this)).then(() => {
        this.close();
      }, (err) => {
        if (!this.#closed) {
          this.#closed = true;
          this.#controller.error(err);
        }
      });
    }
  }

  /**
   * Enqueues a `StartDocumentEvent`.
   * @param args Constructor arguments forwarded to `StartDocumentEvent`.
   */
  startDocument(...args: ConstructorParameters<typeof StartDocumentEvent>): void {
    this.#controller.enqueue(new StartDocumentEvent(...args));
  }

  /**
   * Enqueues an `EndDocumentEvent`.
   * @param args Constructor arguments forwarded to `EndDocumentEvent`.
   */
  endDocument(...args: ConstructorParameters<typeof EndDocumentEvent>): void {
    this.#controller.enqueue(new EndDocumentEvent(...args));
  }

  /**
   * Enqueues a `CommentEvent`.
   * @param args Constructor arguments forwarded to `CommentEvent`.
   */
  comment(...args: ConstructorParameters<typeof CommentEvent>): void {
    this.#controller.enqueue(new CommentEvent(...args));
  }

  /**
   * Enqueues a `SectionEvent`.
   * @param args Constructor arguments forwarded to `SectionEvent`.
   */
  section(...args: ConstructorParameters<typeof SectionEvent>): void {
    this.#controller.enqueue(new SectionEvent(...args));
  }

  /**
   * Enqueues an `EntryEvent`.
   * @param args Constructor arguments forwarded to `EntryEvent`.
   */
  entry(...args: ConstructorParameters<typeof EntryEvent>): void {
    this.#controller.enqueue(new EntryEvent(...args));
  }

  /**
   * Closes the underlying `ReadableStream` controller.
   */
  close(): void {
    if (this.#closed) return;
    this.#closed = true;
    this.#controller.close();
  }

  /**
   * Disposes the stream by closing it.
   */
  [Symbol.dispose](): void {
    this.close();
  }
}
