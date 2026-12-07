import {
  TextToEventParser as JSONTextToEventParser,
  type StreamEvent as SAJEventInterface,
} from "@simple-api-stream/json";
import type { MessageSSEEventInterface, SSEEventInterface } from "../event-interface/index.js";

/**
 * Conversion mode for `SSEEventToJSONEventTransformStream`:
 * - `"payload"` (default): parses each SSE `message` event's `data` string as JSON into SAJ events (ideal for JSON-over-SSE streams such as LLM APIs).
 * - `"message"`: emits each SSE `message` event as a SAJ JSON object (`{ data, event?, id?, retry? }`).
 */
export type SSEToJSONMode = "payload" | "message";

/**
 * Predicate or matcher to skip specific `data` payloads in `"payload"` mode (e.g. `"[DONE]"`).
 */
export type SSEPayloadSkipMatcher
  = string
    | RegExp
    | ((data: string, event: MessageSSEEventInterface) => boolean);

/**
 * Error thrown by `SSEEventToJSONEventTransformStream` when an SSE message payload fails JSON parsing.
 */
export class SSEEventToJSONEventTransformStreamError extends Error {
  /**
   * Creates a new `SSEEventToJSONEventTransformStreamError`.
   *
   * @param message Human-readable error description.
   * @param options Standard `ErrorOptions` (such as `cause`).
   */
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "SSEEventToJSONEventTransformStreamError";
  }
}

/**
 * Configuration options for `SSEEventToJSONEventTransformStream`.
 */
export type SSEEventToJSONEventTransformStreamOptions = {
  /** Conversion mode (`"payload"` default, or `"message"`). */
  mode?: SSEToJSONMode
  /** Wrap each emitted JSON value in `startDocument` / `endDocument` (default: `true`). */
  makeDocument?: boolean
  /**
   * Optional matcher to skip non-JSON sentinel payloads in `"payload"` mode (e.g. `"[DONE]"`).
   */
  skipData?: SSEPayloadSkipMatcher
  /** Allow JSONC comments when parsing `data` in `"payload"` mode (default: `false`). */
  allowComments?: boolean
  /** Allow trailing commas when parsing `data` in `"payload"` mode (default: `false`). */
  allowTrailingCommas?: boolean
};

function shouldSkipPayload(
  matcher: SSEPayloadSkipMatcher | undefined,
  event: MessageSSEEventInterface,
): boolean {
  if (matcher === undefined) return false;
  if (typeof matcher === "string") return event.data === matcher;
  if (matcher instanceof RegExp) return matcher.test(event.data);
  return matcher(event.data, event);
}

/**
 * A `TransformStream` that converts SSE events into SAJ (Simple API for JSON) events.
 */
export class SSEEventToJSONEventTransformStream extends TransformStream<SSEEventInterface, SAJEventInterface> {
  /**
   * Creates a new `SSEEventToJSONEventTransformStream`.
   *
   * @param options Optional conversion mode, document framing, and JSON parser options.
   */
  constructor(options?: SSEEventToJSONEventTransformStreamOptions) {
    const mode = options?.mode ?? "payload";
    const makeDocument = options?.makeDocument ?? true;
    const skipData = options?.skipData;
    const allowComments = options?.allowComments;
    const allowTrailingCommas = options?.allowTrailingCommas;

    super({
      transform(event, controller) {
        if (event.name !== "message") return;

        if (mode === "message") {
          if (makeDocument) controller.enqueue({ name: "startDocument", kind: "json" });
          controller.enqueue({ name: "startMap" });
          controller.enqueue({ name: "key", key: "data" });
          controller.enqueue({ name: "value", type: "string", value: event.data });
          if (event.event !== undefined) {
            controller.enqueue({ name: "key", key: "event" });
            controller.enqueue({ name: "value", type: "string", value: event.event });
          }
          if (event.id !== undefined) {
            controller.enqueue({ name: "key", key: "id" });
            controller.enqueue({ name: "value", type: "string", value: event.id });
          }
          if (event.retry !== undefined) {
            controller.enqueue({ name: "key", key: "retry" });
            controller.enqueue({ name: "value", type: "number", value: event.retry });
          }
          controller.enqueue({ name: "endMap" });
          if (makeDocument) controller.enqueue({ name: "endDocument" });
          return;
        }

        if (shouldSkipPayload(skipData, event)) return;

        const enqueue = (saj: SAJEventInterface): void => {
          controller.enqueue(saj);
        };
        const parser = new JSONTextToEventParser({
          skipDocument: !makeDocument,
          allowComments,
          allowTrailingCommas,
          handler: {
            onStartDocument: enqueue,
            onEndDocument: enqueue,
            onStartMap: enqueue,
            onEndMap: enqueue,
            onStartArray: enqueue,
            onEndArray: enqueue,
            onKey: enqueue,
            onValue: enqueue,
            onComment: enqueue,
            onError: (err: unknown) => {
              throw new SSEEventToJSONEventTransformStreamError(
                err instanceof Error ? err.message : String(err),
                { cause: err },
              );
            },
          },
        });
        parser.enqueue(event.data);
        parser.flush();
      },
    });
  }
}
