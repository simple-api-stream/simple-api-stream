import type { SAUEventInterface } from "./event-interface/index.js";
import { encodeUrlEncodedEntryBytes } from "./encodeEntry.js";
import type { EventToBinaryTransformStreamOptions } from "./EventToBinaryTransformStream.js";

/**
 * Configuration options for `EventToTextTransformStream`.
 */
export type EventToTextTransformStreamOptions = EventToBinaryTransformStreamOptions;

/**
 * Error thrown by `EventToTextTransformStream` when an invalid SAU event sequence is encountered.
 */
export class EventToTextTransformStreamError extends Error {
  /**
   * Creates a new `EventToTextTransformStreamError`.
   *
   * @param message Human-readable error description.
   * @param options Standard `ErrorOptions` (such as `cause`).
   */
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "EventToTextTransformStreamError";
  }
}

const asciiDecoder = new TextDecoder("ascii");

/**
 * A `TransformStream` that serializes SAU events into `application/x-www-form-urlencoded` ASCII text chunks (`string`).
 */
export class EventToTextTransformStream extends TransformStream<SAUEventInterface, string> {
  /**
   * Creates a new `EventToTextTransformStream`.
   *
   * @param options Optional serializer configuration (`spaceAsPlus`, `omitEmptyEquals`, `summarize`).
   */
  constructor(options?: EventToTextTransformStreamOptions) {
    const spaceAsPlus = options?.spaceAsPlus ?? true;
    const omitEmptyEquals = options?.omitEmptyEquals ?? false;
    const summarize = options?.summarize ?? false;
    let inDocument = false;
    let entryIndex = 0;
    const buffer: string[] = [];

    const emit = (text: string, controller: TransformStreamDefaultController<string>): void => {
      if (summarize) {
        buffer.push(text);
      }
      else {
        controller.enqueue(text);
      }
    };

    const flushBuffer = (controller: TransformStreamDefaultController<string>): void => {
      if (summarize && buffer.length > 0) {
        controller.enqueue(buffer.join(""));
        buffer.length = 0;
      }
    };

    super({
      transform(event, controller) {
        switch (event.name) {
          case "startDocument":
            if (inDocument) {
              throw new EventToTextTransformStreamError("Unexpected startDocument while already in document");
            }
            inDocument = true;
            entryIndex = 0;
            return;
          case "endDocument":
            if (!inDocument) {
              throw new EventToTextTransformStreamError("Unexpected endDocument outside document");
            }
            inDocument = false;
            entryIndex = 0;
            flushBuffer(controller);
            return;
          case "entry": {
            const bytes = encodeUrlEncodedEntryBytes(event, entryIndex, spaceAsPlus, omitEmptyEquals);
            entryIndex += 1;
            emit(asciiDecoder.decode(bytes), controller);
          }
        }
      },
      flush(controller) {
        if (inDocument) {
          throw new EventToTextTransformStreamError("Unexpected end of stream before endDocument");
        }
        flushBuffer(controller);
      },
    });
  }
}
