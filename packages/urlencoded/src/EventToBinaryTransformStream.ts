import type { SAUEventInterface } from "./event-interface/index.js";
import { encodeUrlEncodedEntryBytes } from "./encodeEntry.js";

/**
 * Error thrown by `EventToBinaryTransformStream` when an invalid SAU event sequence is encountered.
 */
export class EventToBinaryTransformStreamError extends Error {
  /**
   * Creates a new `EventToBinaryTransformStreamError`.
   *
   * @param message Human-readable error description.
   * @param options Standard `ErrorOptions` (such as `cause`).
   */
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "EventToBinaryTransformStreamError";
  }
}

/**
 * Configuration options for `EventToBinaryTransformStream`.
 */
export type EventToBinaryTransformStreamOptions = {
  /**
   * Encode ASCII space (`0x20`) as `+` (`0x2B`) per the WHATWG `application/x-www-form-urlencoded` serializer
   * (default: `true`). Set to `false` to encode spaces as `%20`.
   */
  spaceAsPlus?: boolean
  /**
   * When `true`, omits the `=` delimiter whenever `event.value === ""`.
   * When `false` (default), omits `=` only when `event.hasValue === false && event.value === ""`.
   */
  omitEmptyEquals?: boolean
  /**
   * When `true`, buffers serialized bytes per document (or until flush) and emits a single combined `Uint8Array` chunk.
   * Defaults to `false` (streams chunks incrementally per entry).
   */
  summarize?: boolean
};

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const c of chunks) {
    total += c.byteLength;
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

/**
 * A `TransformStream` that serializes SAU events into `application/x-www-form-urlencoded` byte chunks (`Uint8Array`).
 */
export class EventToBinaryTransformStream extends TransformStream<SAUEventInterface, Uint8Array> {
  /**
   * Creates a new `EventToBinaryTransformStream`.
   *
   * @param options Optional serializer configuration.
   */
  constructor(options?: EventToBinaryTransformStreamOptions) {
    const spaceAsPlus = options?.spaceAsPlus ?? true;
    const omitEmptyEquals = options?.omitEmptyEquals ?? false;
    const summarize = options?.summarize ?? false;
    let inDocument = false;
    let entryIndex = 0;
    const buffer: Uint8Array[] = [];

    const emit = (bytes: Uint8Array, controller: TransformStreamDefaultController<Uint8Array>): void => {
      if (summarize) {
        buffer.push(bytes);
      }
      else {
        controller.enqueue(bytes);
      }
    };

    const flushBuffer = (controller: TransformStreamDefaultController<Uint8Array>): void => {
      if (summarize && buffer.length > 0) {
        controller.enqueue(concatBytes(buffer));
        buffer.length = 0;
      }
    };

    super({
      transform(event, controller) {
        switch (event.name) {
          case "startDocument":
            if (inDocument) {
              throw new EventToBinaryTransformStreamError("Unexpected startDocument while already in document");
            }
            inDocument = true;
            entryIndex = 0;
            return;
          case "endDocument":
            if (!inDocument) {
              throw new EventToBinaryTransformStreamError("Unexpected endDocument outside document");
            }
            inDocument = false;
            entryIndex = 0;
            flushBuffer(controller);
            return;
          case "entry": {
            const out = encodeUrlEncodedEntryBytes(event, entryIndex, spaceAsPlus, omitEmptyEquals);
            entryIndex += 1;
            emit(out, controller);
          }
        }
      },
      flush(controller) {
        if (inDocument) {
          throw new EventToBinaryTransformStreamError("Unexpected end of stream before endDocument");
        }
        flushBuffer(controller);
      },
    });
  }
}
