import {
  responseToTextStream,
  type ResponseLike,
  type ResponseToTextStreamOptions,
} from "@simple-api-stream/core";
import type { SSEMessage } from "./event-interface/index.js";
import {
  EventToObjectTransformStream,
  type SSEMessageMapper,
} from "./EventToObjectTransformStream.js";
import {
  TextToEventTransformStream,
  type TextToEventTransformStreamOptions,
} from "./TextToEventTransformStream.js";

export type { SSEMessageMapper } from "./EventToObjectTransformStream.js";

/**
 * Configuration options for `parseResponse`.
 */
export type ParseResponseOptions<T = SSEMessage> = ResponseToTextStreamOptions & {
  /** Options forwarded to `TextToEventTransformStream`. */
  parser?: TextToEventTransformStreamOptions
  /** Optional mapper transforming each `SSEMessage` into `T` (or returning `skip` to filter out messages such as `"[DONE]"`). */
  mapMessage?: SSEMessageMapper<T>
};

function isSSEMediaType(mediaType: string | null): boolean {
  return mediaType === "text/event-stream";
}

/**
 * Validates a Fetch `Response` (checking `Content-Type: text/event-stream` by default) and streams dispatched `SSEMessage` objects (or mapped `T` values).
 * @param response Fetch `Response` (or compatible response-like object) containing an SSE body.
 * @param options Configuration options for response validation, SSE parsing, and message mapping.
 */
export function parseResponse<T = SSEMessage>(
  response: ResponseLike,
  options?: ParseResponseOptions<T>,
): ReadableStream<T> {
  return responseToTextStream(response, options, isSSEMediaType)
    .pipeThrough(new TextToEventTransformStream({ skipDocument: true, ...options?.parser }))
    .pipeThrough(new EventToObjectTransformStream<T>({ mapMessage: options?.mapMessage }));
}
