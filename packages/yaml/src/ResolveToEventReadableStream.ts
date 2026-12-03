import {
  AliasEvent,
  CommentEvent,
  EndDocumentEvent,
  EndMapEvent,
  EndArrayEvent,
  KeyEvent,
  ScalarEvent,
  StartDocumentEvent,
  StartMapEvent,
  StartArrayEvent,
} from "./event/index.js";
import type { SAYEventInterface, ScalarValueType } from "./event-interface/index.js";
import type { SAYResolver } from "./interface/index.js";

/**
 * A `ReadableStream` that allows programmatic emission of SAY events via `SAYResolver` methods.
 */
export class ResolveToEventReadableStream extends ReadableStream<SAYEventInterface> implements SAYResolver {
  #controller: ReadableStreamDefaultController<SAYEventInterface>;
  #closed = false;

  /**
   * Creates a new `ResolveToEventReadableStream`.
   * @param resolver Optional callback invoked with this stream's `SAYResolver` interface to emit events; the stream closes when it completes.
   */
  constructor(resolver?: (resolve: SAYResolver) => void | Promise<void>) {
    let controller_!: ReadableStreamDefaultController<SAYEventInterface>;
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
   * Enqueues a `StartMapEvent`.
   * @param args Constructor arguments forwarded to `StartMapEvent`.
   */
  startMap(...args: ConstructorParameters<typeof StartMapEvent>): void {
    this.#controller.enqueue(new StartMapEvent(...args));
  }

  /**
   * Enqueues an `EndMapEvent`.
   * @param args Constructor arguments forwarded to `EndMapEvent`.
   */
  endMap(...args: ConstructorParameters<typeof EndMapEvent>): void {
    this.#controller.enqueue(new EndMapEvent(...args));
  }

  /**
   * Enqueues a `StartArrayEvent`.
   * @param args Constructor arguments forwarded to `StartArrayEvent`.
   */
  startArray(...args: ConstructorParameters<typeof StartArrayEvent>): void {
    this.#controller.enqueue(new StartArrayEvent(...args));
  }

  /**
   * Enqueues an `EndArrayEvent`.
   * @param args Constructor arguments forwarded to `EndArrayEvent`.
   */
  endArray(...args: ConstructorParameters<typeof EndArrayEvent>): void {
    this.#controller.enqueue(new EndArrayEvent(...args));
  }

  /**
   * Enqueues a `KeyEvent`.
   * @param args Constructor arguments forwarded to `KeyEvent`.
   */
  key(...args: ConstructorParameters<typeof KeyEvent>): void {
    this.#controller.enqueue(new KeyEvent(...args));
  }

  /**
   * Enqueues a `ScalarEvent`.
   * @param args Constructor arguments forwarded to `ScalarEvent`.
   */
  scalar<VT extends ScalarValueType>(...args: ConstructorParameters<typeof ScalarEvent<VT>>): void {
    this.#controller.enqueue(new ScalarEvent(...args).toInterface());
  }

  /**
   * Enqueues an `AliasEvent`.
   * @param args Constructor arguments forwarded to `AliasEvent`.
   */
  alias(...args: ConstructorParameters<typeof AliasEvent>): void {
    this.#controller.enqueue(new AliasEvent(...args));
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
