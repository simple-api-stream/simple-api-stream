import {
  EndDocumentEvent,
  EndPartEvent,
  PartBodyEvent,
  PartHeaderEvent,
  StartDocumentEvent,
  StartPartEvent,
} from "./event/index.js";
import type { MultipartEventInterface } from "./event-interface/index.js";
import type { MultipartBodyInput, MultipartResolver } from "./interface/index.js";

const textEncoder = new TextEncoder();

function toByteStream(input: MultipartBodyInput): ReadableStream<Uint8Array<ArrayBuffer>> {
  if (input instanceof ReadableStream) {
    return input;
  }
  if (input instanceof Blob) {
    return input.stream();
  }
  const bytes = typeof input === "string" ? textEncoder.encode(input) : input;
  const copy = new Uint8Array(new ArrayBuffer(bytes.length));
  copy.set(bytes);
  return new ReadableStream<Uint8Array<ArrayBuffer>>({
    start(controller) {
      if (copy.length > 0) {
        controller.enqueue(copy);
      }
      controller.close();
    },
  });
}

function emptyByteStream(): ReadableStream<Uint8Array<ArrayBuffer>> {
  return new ReadableStream<Uint8Array<ArrayBuffer>>({
    start(controller) {
      controller.close();
    },
  });
}

/**
 * A `ReadableStream` that allows programmatic emission of Type 1 multipart events
 * via `MultipartResolver` methods (supports both callback and `using` imperative styles).
 */
export class ResolveToEventReadableStream
  extends ReadableStream<MultipartEventInterface>
  implements MultipartResolver, Disposable {
  #controller: ReadableStreamDefaultController<MultipartEventInterface>;
  #closed = false;

  constructor(resolver?: (resolve: MultipartResolver) => void | Promise<void>) {
    let controller_!: ReadableStreamDefaultController<MultipartEventInterface>;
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

  startPart(): void {
    this.#controller.enqueue(new StartPartEvent());
  }

  partHeader(key: string, value: string): void {
    this.#controller.enqueue(new PartHeaderEvent(key, value));
  }

  partBody(body: MultipartBodyInput): void {
    this.#controller.enqueue(new PartBodyEvent(toByteStream(body)));
  }

  endPart(): void {
    this.#controller.enqueue(new EndPartEvent());
  }

  /**
   * Convenience method that emits `StartPart`, `PartHeader` (for each header on `response`),
   * `PartBody` (from `response.body`), and `EndPart`.
   */
  partResponse(response: Response): void {
    this.startPart();
    response.headers.forEach((value, key) => {
      this.partHeader(key, value);
    });
    this.#controller.enqueue(new PartBodyEvent(response.body ?? emptyByteStream()));
    this.endPart();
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
