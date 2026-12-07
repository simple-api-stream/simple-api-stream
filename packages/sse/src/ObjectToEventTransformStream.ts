import { EndDocumentEvent, SSEMessageEvent, StartDocumentEvent } from "./event/index.js";
import type { SSEEventInterface, SSEMessage } from "./event-interface/index.js";

const skip = Symbol.for("ObjectToEventTransformStream.skip");

/**
 * Callback that maps an arbitrary input value into an `SSEMessage` (or returns `skip` to omit it).
 */
export type ObjectToEventMessageMapper<T> = (
  input: T,
  context: { skip: typeof skip },
) => SSEMessage | typeof skip;

/**
 * Configuration options for `ObjectToEventTransformStream`.
 */
export type ObjectToEventTransformStreamOptions<T = SSEMessage> = {
  /** Wrap emitted message events in `startDocument` / `endDocument` (default: `true`). */
  makeDocument?: boolean
  /** Optional mapper converting each input chunk into an `SSEMessage` (or returning `skip`). */
  mapMessage?: ObjectToEventMessageMapper<T>
};

/**
 * Error thrown by `ObjectToEventTransformStream` when an invalid `SSEMessage` or mapper error is encountered.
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

function validateMessage(value: unknown): SSEMessage {
  if (typeof value !== "object" || value === null || typeof (value as Record<string, unknown>).data !== "string") {
    throw new ObjectToEventTransformStreamError("SSE message object must have a string `data` property");
  }
  const msg = value as Record<string, unknown>;
  if (msg.event !== undefined && typeof msg.event !== "string") {
    throw new ObjectToEventTransformStreamError("SSE message `event` must be a string when specified");
  }
  if (msg.id !== undefined && typeof msg.id !== "string") {
    throw new ObjectToEventTransformStreamError("SSE message `id` must be a string when specified");
  }
  if (msg.retry !== undefined && (typeof msg.retry !== "number" || !Number.isInteger(msg.retry) || msg.retry < 0)) {
    throw new ObjectToEventTransformStreamError("SSE message `retry` must be a non-negative integer when specified");
  }
  return msg as unknown as SSEMessage;
}

/**
 * A `TransformStream` that converts `SSEMessage` objects (or custom mapped values via `mapMessage`)
 * into a stream of SSE events.
 */
export class ObjectToEventTransformStream<T = SSEMessage> extends TransformStream<T, SSEEventInterface> {
  static readonly skip: typeof skip = skip;

  /**
   * Creates a new `ObjectToEventTransformStream`.
   *
   * @param options Optional document framing and message mapper configuration.
   */
  constructor(options?: ObjectToEventTransformStreamOptions<T>) {
    const makeDocument = options?.makeDocument ?? true;
    const mapMessage = options?.mapMessage;
    let documentStarted = false;

    const ensureDocumentStarted = (controller: TransformStreamDefaultController<SSEEventInterface>): void => {
      if (makeDocument && !documentStarted) {
        documentStarted = true;
        controller.enqueue(new StartDocumentEvent());
      }
    };

    super({
      transform(chunk, controller) {
        let resolved: unknown = chunk;
        if (mapMessage) {
          try {
            resolved = mapMessage(chunk, { skip });
          }
          catch (err: unknown) {
            throw new ObjectToEventTransformStreamError(
              err instanceof Error ? err.message : String(err),
              { cause: err },
            );
          }
          if (resolved === skip) return;
        }
        const message = validateMessage(resolved);
        ensureDocumentStarted(controller);
        controller.enqueue(new SSEMessageEvent(message));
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
