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

  startDocument(...args: ConstructorParameters<typeof StartDocumentEvent>): void {
    this.#controller.enqueue(new StartDocumentEvent(...args));
  }

  endDocument(...args: ConstructorParameters<typeof EndDocumentEvent>): void {
    this.#controller.enqueue(new EndDocumentEvent(...args));
  }

  comment(...args: ConstructorParameters<typeof CommentEvent>): void {
    this.#controller.enqueue(new CommentEvent(...args));
  }

  startMap(...args: ConstructorParameters<typeof StartMapEvent>): void {
    this.#controller.enqueue(new StartMapEvent(...args));
  }

  endMap(...args: ConstructorParameters<typeof EndMapEvent>): void {
    this.#controller.enqueue(new EndMapEvent(...args));
  }

  startArray(...args: ConstructorParameters<typeof StartArrayEvent>): void {
    this.#controller.enqueue(new StartArrayEvent(...args));
  }

  endArray(...args: ConstructorParameters<typeof EndArrayEvent>): void {
    this.#controller.enqueue(new EndArrayEvent(...args));
  }

  key(...args: ConstructorParameters<typeof KeyEvent>): void {
    this.#controller.enqueue(new KeyEvent(...args));
  }

  scalar<VT extends ScalarValueType>(...args: ConstructorParameters<typeof ScalarEvent<VT>>): void {
    this.#controller.enqueue(new ScalarEvent(...args).toInterface());
  }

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
