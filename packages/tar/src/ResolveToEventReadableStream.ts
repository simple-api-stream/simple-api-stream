import { EndDocumentEvent, StartDocumentEvent } from "./event/index.js";
import type { TarEntryInput, TarEventInterface } from "./event-interface/index.js";
import type { TarResolver } from "./interface/index.js";
import { tarEntryInputToEvent } from "./ObjectToEventTransformStream.js";

/**
 * A `ReadableStream` that allows programmatic emission of TAR archive events
 * via `TarResolver` methods (supports both callback and `using` imperative styles).
 */
export class ResolveToEventReadableStream
  extends ReadableStream<TarEventInterface>
  implements TarResolver, Disposable {
  #controller: ReadableStreamDefaultController<TarEventInterface>;
  #closed = false;

  /**
   * Creates a new `ResolveToEventReadableStream`.
   *
   * @param resolver Optional callback invoked with this resolver to emit events and auto-close the stream.
   */
  constructor(resolver?: (resolve: TarResolver) => void | Promise<void>) {
    let controller_!: ReadableStreamDefaultController<TarEventInterface>;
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
   * Emits a TAR entry event from a `TarEntryInput` descriptor.
   *
   * @param input Entry metadata and optional body payload.
   */
  entry(input: TarEntryInput): void {
    this.#controller.enqueue(tarEntryInputToEvent(input));
  }

  /**
   * Convenience helper to emit a regular file entry (`type: "file"`).
   *
   * @param name File path in the archive.
   * @param body File contents (`string`, `Uint8Array`, or `ReadableStream` with `options.size`).
   * @param options Optional extra header metadata.
   */
  file(
    name: string,
    body: Uint8Array | string | ReadableStream<Uint8Array>,
    options?: Omit<TarEntryInput, "name" | "type" | "body">,
  ): void {
    this.entry({ ...options, name, type: "file", body });
  }

  /**
   * Convenience helper to emit a directory entry (`type: "directory"`).
   *
   * @param name Directory path in the archive.
   * @param options Optional extra header metadata.
   */
  directory(name: string, options?: Omit<TarEntryInput, "name" | "type" | "body" | "size">): void {
    this.entry({ ...options, name, type: "directory" });
  }

  /**
   * Convenience helper to emit a symbolic link entry (`type: "symlink"`).
   *
   * @param name Symlink path in the archive.
   * @param linkname Link target path.
   * @param options Optional extra header metadata.
   */
  symlink(
    name: string,
    linkname: string,
    options?: Omit<TarEntryInput, "name" | "type" | "linkname" | "body" | "size">,
  ): void {
    this.entry({ ...options, name, type: "symlink", linkname });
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
