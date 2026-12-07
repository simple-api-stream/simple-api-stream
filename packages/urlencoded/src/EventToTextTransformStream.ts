import type { SAUEventInterface } from "./event-interface/index.js";
import {
  EventToBinaryTransformStream,
  type EventToBinaryTransformStreamOptions,
} from "./EventToBinaryTransformStream.js";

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
    const binary = new EventToBinaryTransformStream(options);
    const writer = binary.writable.getWriter();
    const reader = binary.readable.getReader();

    let controller_!: TransformStreamDefaultController<string>;
    const pump = (async () => {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        controller_.enqueue(asciiDecoder.decode(value));
      }
    })();
    pump.catch(() => {});

    super({
      start(controller) {
        controller_ = controller;
      },
      async transform(chunk) {
        try {
          await writer.write(chunk);
        }
        catch (err: unknown) {
          throw new EventToTextTransformStreamError(
            err instanceof Error ? err.message : String(err),
            { cause: err },
          );
        }
      },
      async flush() {
        try {
          await writer.close();
          await pump;
        }
        catch (err: unknown) {
          throw new EventToTextTransformStreamError(
            err instanceof Error ? err.message : String(err),
            { cause: err },
          );
        }
      },
    });
  }
}
