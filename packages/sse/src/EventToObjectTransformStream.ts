import type { SSEEventInterface, SSEMessage } from "./event-interface/index.js";

const skip = Symbol.for("EventToObjectTransformStream.skip");

/**
 * Callback that maps a dispatched `SSEMessage` into a custom value of type `T` (or returns `skip` to omit it).
 */
export type SSEMessageMapper<T> = (
  message: SSEMessage,
  context: { skip: typeof skip },
) => T | typeof skip;

/**
 * Configuration options for `EventToObjectTransformStream`.
 */
export type EventToObjectTransformStreamOptions<T = SSEMessage> = {
  /** Optional mapper transforming each `SSEMessage` into `T` (or returning `skip` to filter out messages such as `"[DONE]"`). */
  mapMessage?: SSEMessageMapper<T>
};

/**
 * Error thrown by `EventToObjectTransformStream` when an invalid SSE event sequence or mapper error is encountered.
 */
export class EventToObjectTransformStreamError extends Error {
  /**
   * Creates a new `EventToObjectTransformStreamError`.
   *
   * @param message Human-readable error description.
   * @param options Standard `ErrorOptions` (such as `cause`).
   */
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "EventToObjectTransformStreamError";
  }
}

/**
 * A `TransformStream` that converts SSE events into plain `SSEMessage` objects (or custom mapped values of type `T`).
 */
export class EventToObjectTransformStream<T = SSEMessage> extends TransformStream<SSEEventInterface, T> {
  static readonly skip: typeof skip = skip;

  /**
   * Creates a new `EventToObjectTransformStream`.
   *
   * @param options Optional message mapper configuration.
   */
  constructor(options?: EventToObjectTransformStreamOptions<T>) {
    const mapMessage = options?.mapMessage;
    let inDocument = false;

    super({
      transform(event, controller) {
        switch (event.name) {
          case "startDocument":
            if (inDocument) {
              throw new EventToObjectTransformStreamError("Unexpected startDocument while already in document");
            }
            inDocument = true;
            return;
          case "endDocument":
            if (!inDocument) {
              throw new EventToObjectTransformStreamError("Unexpected endDocument outside document");
            }
            inDocument = false;
            return;
          case "comment":
            return;
          case "message": {
            const msg: SSEMessage = {
              data: event.data,
              ...(event.event !== undefined ? { event: event.event } : {}),
              ...(event.id !== undefined ? { id: event.id } : {}),
              ...(event.retry !== undefined ? { retry: event.retry } : {}),
            };
            if (!mapMessage) {
              controller.enqueue(msg as T);
              return;
            }
            let mapped: T | typeof skip;
            try {
              mapped = mapMessage(msg, { skip });
            }
            catch (err: unknown) {
              throw new EventToObjectTransformStreamError(
                err instanceof Error ? err.message : String(err),
                { cause: err },
              );
            }
            if (mapped !== skip) {
              controller.enqueue(mapped);
            }
          }
        }
      },
      flush() {
        if (inDocument) {
          throw new EventToObjectTransformStreamError("Unexpected end of stream before endDocument");
        }
      },
    });
  }
}
