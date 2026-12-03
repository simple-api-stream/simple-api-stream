import { toErrorMessage } from "./utils/index.js";
import { CdataEvent, CommentEvent, DoctypePublicEvent, DoctypeSimpleEvent, DoctypeSystemEvent, EndElementEvent, StartElementEvent, TextEvent, ProcessingInstructionEvent, XMLStylesheetDeclarationEvent, XMLDeclarationEvent, StartDocumentEvent, EndDocumentEvent } from "./event/index.js";
import type { SAXEventInterface } from "./event-interface/index.js";
import type { SAXResolver } from "./interface/index.js";

type Status = object;

/**
 * Error thrown by `ResolveToEventReadableStream` when an invalid operation or argument is provided.
 */
export class ResolveToEventReadableStreamError extends Error implements Status {
  /**
   * Creates a new `ResolveToEventReadableStreamError`.
   * @param message The error message.
   * @param _status Snapshot of the stream status at the time of the error.
   * @param options Standard `ErrorOptions` (such as `cause`).
   */
  constructor(message: string, _status: Status, options?: ErrorOptions) {
    super(message, options);
    this.name = "ResolveToEventReadableStreamError";
  }
}

/**
 * A `ReadableStream` implementation that emits SAX-style XML events
 * by providing an imperative API via the `SimpleSAXResolver` interface.
 *
 * Instead of parsing XML text, this stream allows you to manually
 * emit SAX event objects (such as elements, text, CDATA, comments, etc.)
 * through method calls, which are then pushed to the readable stream.
 *
 * This is particularly useful for scenarios where you want to **programmatically construct** or
 * transform SAX event streams, rather than derive them from XML text input.
 *
 * ## Example:
 * ```ts
 * const stream = new ResolveToEventReadableStream();
 * const reader = stream.getReader();
 *
 * stream.startElement("greeting", {});
 * stream.text("Hello");
 * stream.endElement("greeting");
 * stream.close();
 *
 * while (true) {
 *   const { value, done } = await reader.read();
 *   if (done) break;
 *   console.log(value); // instance of SAXEventInterface
 * }
 * ```
 *
 * @implements {SAXResolver}
 * @see SAXResolver
 * @see SAXEventInterface
 * @see CdataEvent
 * @see DoctypeSimpleEvent
 * @see ProcessingInstructionEvent
 * @see XMLDeclarationEvent
 * @see XMLStylesheetDeclarationEvent
 */
export class ResolveToEventReadableStream extends ReadableStream<SAXEventInterface> implements SAXResolver {
  #controller!: ReadableStreamDefaultController<SAXEventInterface>;
  #closed = false;

  constructor() {
    let controller_!: ReadableStreamDefaultController<SAXEventInterface>;
    // Capture the controller reference outside since `controller` cannot be accessed before calling `super()`
    super({
      start: (controller) => {
        controller_ = controller;
      },
      cancel: () => {
        this.#closed = true;
      },
    });
    this.#controller = controller_;
  }

  #status(): Status {
    return {};
  }

  #makeError(message: string | Error, options?: ErrorOptions) {
    ({ message, options } = toErrorMessage(message, options));
    return new ResolveToEventReadableStreamError(message, this.#status(), options);
  }

  /**
   * Enqueues a `ProcessingInstructionEvent`, `XMLDeclarationEvent`, or `XMLStylesheetDeclarationEvent`.
   * @param args Constructor arguments for `ProcessingInstructionEvent`, `XMLDeclarationEvent`, or `XMLStylesheetDeclarationEvent`.
   */
  processingInstruction(...args: ConstructorParameters<typeof ProcessingInstructionEvent | typeof XMLDeclarationEvent | typeof XMLStylesheetDeclarationEvent>): void {
    if (typeof args[0] === "string") {
      this.#controller.enqueue(new ProcessingInstructionEvent(...args as ConstructorParameters<typeof ProcessingInstructionEvent>));
      return;
    }
    const options = args[0];
    if (options.target === "xml") {
      this.#controller.enqueue(new XMLDeclarationEvent(options));
      return;
    }
    else if (options.target === "xml-stylesheet") {
      this.#controller.enqueue(new XMLStylesheetDeclarationEvent(options));
      return;
    }
    const error = this.#makeError(`not support parameter.`);
    Object.assign(error as unknown as Record<string, unknown>, { args });
    throw error;
  }

  /**
   * Enqueues a `CdataEvent`.
   * @param args Constructor arguments for `CdataEvent`.
   */
  cdata(...args: ConstructorParameters<typeof CdataEvent>): void {
    this.#controller.enqueue(new CdataEvent(...args));
  }

  /**
   * Enqueues a `CommentEvent`.
   * @param args Constructor arguments for `CommentEvent`.
   */
  comment(...args: ConstructorParameters<typeof CommentEvent>): void {
    this.#controller.enqueue(new CommentEvent(...args));
  }

  /**
   * Enqueues a `DoctypeSimpleEvent`.
   * @param args Constructor arguments for `DoctypeSimpleEvent`.
   */
  doctype(...args: ConstructorParameters<typeof DoctypeSimpleEvent>): void;
  /**
   * Enqueues a `DoctypeSystemEvent`.
   * @param args Constructor arguments for `DoctypeSystemEvent`.
   */
  doctype(...args: ConstructorParameters<typeof DoctypeSystemEvent>): void;
  /**
   * Enqueues a `DoctypePublicEvent`.
   * @param args Constructor arguments for `DoctypePublicEvent`.
   */
  doctype(...args: ConstructorParameters<typeof DoctypePublicEvent>): void;
  /**
   * Enqueues a `DoctypeSimpleEvent`, `DoctypeSystemEvent`, or `DoctypePublicEvent`.
   * @param args Constructor arguments for the doctype event.
   */
  doctype(...args: ConstructorParameters<typeof DoctypeSimpleEvent | typeof DoctypeSystemEvent | typeof DoctypePublicEvent>): void {
    if (args[1]?.dtdType === "PUBLIC") {
      this.#controller.enqueue(new DoctypePublicEvent(...args as ConstructorParameters<typeof DoctypePublicEvent>));
    }
    else if (args[1]?.dtdType === "SYSTEM") {
      this.#controller.enqueue(new DoctypeSystemEvent(...args as ConstructorParameters<typeof DoctypeSystemEvent>));
    }
    else {
      this.#controller.enqueue(new DoctypeSimpleEvent(...args as ConstructorParameters<typeof DoctypeSimpleEvent>));
    }
  }

  /**
   * Enqueues an `EndElementEvent`.
   * @param args Constructor arguments for `EndElementEvent`.
   */
  endElement(...args: ConstructorParameters<typeof EndElementEvent>): void {
    this.#controller.enqueue(new EndElementEvent(...args));
  }

  /**
   * Enqueues a `StartElementEvent`.
   * @param args Constructor arguments for `StartElementEvent`.
   */
  startElement(...args: ConstructorParameters<typeof StartElementEvent>): void {
    this.#controller.enqueue(new StartElementEvent(...args));
  }

  /**
   * Enqueues a `TextEvent`.
   * @param args Constructor arguments for `TextEvent`.
   */
  text(...args: ConstructorParameters<typeof TextEvent>): void {
    this.#controller.enqueue(new TextEvent(...args));
  }

  /**
   * Enqueues a `StartDocumentEvent`.
   */
  startDocument(): void {
    this.#controller.enqueue(new StartDocumentEvent());
  }

  /**
   * Enqueues an `EndDocumentEvent`.
   */
  endDocument(): void {
    this.#controller.enqueue(new EndDocumentEvent());
  }

  /**
   * Closes the underlying `ReadableStream` controller.
   */
  close() {
    if (this.#closed) return;
    this.#closed = true;
    this.#controller.close();
  }

  /**
   * Disposes the stream by closing it.
   */
  [Symbol.dispose]() {
    this.close();
  }
}
