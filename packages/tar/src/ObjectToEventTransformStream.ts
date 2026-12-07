import { EndDocumentEvent, EntryEvent, StartDocumentEvent } from "./event/index.js";
import type {
  TarEntryInput,
  TarEntryType,
  TarEventInterface,
  TarHeader,
} from "./event-interface/index.js";
import { createByteStream } from "./utils.js";

const textEncoder = new TextEncoder();

/**
 * Configuration options for `ObjectToEventTransformStream`.
 */
export type ObjectToEventTransformStreamOptions = {
  /** Wrap emitted entry events in `startDocument` / `endDocument` (default: `true`). */
  makeDocument?: boolean
};

/**
 * Error thrown by `ObjectToEventTransformStream` when an invalid `TarEntryInput` is encountered.
 */
export class ObjectToEventTransformStreamError extends Error {
  /**
   * Creates a new `ObjectToEventTransformStreamError`.
   *
   * @param message Human-readable error description.
   * @param options Standard `ErrorOptions` (such as `cause`).
   */
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "ObjectToEventTransformStreamError";
  }
}

/**
 * Converts a `TarEntryInput` descriptor into a concrete `EntryEvent`.
 *
 * @param input Entry metadata and optional body payload.
 */
export function tarEntryInputToEvent(input: TarEntryInput): EntryEvent {
  if (typeof input !== "object" || input === null || typeof input.name !== "string" || input.name.length === 0) {
    throw new ObjectToEventTransformStreamError("TAR entry input must be an object with a non-empty string `name`");
  }

  const hasBody = input.body !== undefined && input.body !== null;
  const type: TarEntryType = input.type ?? (!hasBody && input.name.endsWith("/") ? "directory" : "file");
  const defaultMode = type === "directory" ? 0o755 : 0o644;

  let size: number;
  let bodyStream: ReadableStream<Uint8Array<ArrayBuffer>>;

  if (!hasBody) {
    size = input.size ?? 0;
    bodyStream = createByteStream(new Uint8Array(0));
  }
  else if (typeof input.body === "string") {
    const encoded = textEncoder.encode(input.body);
    size = input.size ?? encoded.byteLength;
    bodyStream = createByteStream(encoded);
  }
  else if (input.body instanceof Uint8Array) {
    size = input.size ?? input.body.byteLength;
    bodyStream = createByteStream(input.body);
  }
  else {
    if (input.size === undefined || !Number.isSafeInteger(input.size) || input.size < 0) {
      throw new ObjectToEventTransformStreamError(
        `TAR entry "${input.name}" with a ReadableStream body requires a non-negative integer \`size\``,
      );
    }
    size = input.size;
    bodyStream = input.body as ReadableStream<Uint8Array<ArrayBuffer>>;
  }

  const header: TarHeader = {
    name: input.name,
    mode: input.mode ?? defaultMode,
    uid: input.uid ?? 0,
    gid: input.gid ?? 0,
    size,
    mtime: input.mtime ?? new Date(0),
    type,
    linkname: input.linkname ?? "",
    uname: input.uname ?? "",
    gname: input.gname ?? "",
    devmajor: input.devmajor ?? 0,
    devminor: input.devminor ?? 0,
    ...(input.pax !== undefined ? { pax: input.pax } : {}),
  };

  return new EntryEvent(header, bodyStream);
}

/**
 * A `TransformStream` that converts `TarEntryInput` descriptors into a stream of TAR events.
 */
export class ObjectToEventTransformStream extends TransformStream<TarEntryInput, TarEventInterface> {
  /**
   * Creates a new `ObjectToEventTransformStream`.
   *
   * @param options Optional document framing configuration.
   */
  constructor(options?: ObjectToEventTransformStreamOptions) {
    const makeDocument = options?.makeDocument ?? true;
    let documentStarted = false;

    const ensureDocumentStarted = (controller: TransformStreamDefaultController<TarEventInterface>): void => {
      if (makeDocument && !documentStarted) {
        documentStarted = true;
        controller.enqueue(new StartDocumentEvent());
      }
    };

    super({
      transform(chunk, controller) {
        const event = tarEntryInputToEvent(chunk);
        ensureDocumentStarted(controller);
        controller.enqueue(event);
      },
      flush(controller) {
        if (makeDocument) {
          ensureDocumentStarted(controller);
          controller.enqueue(new EndDocumentEvent());
        }
      },
    });
  }
}
