import {
  responseToByteStream,
  type ResponseLike,
  type ResponseToByteStreamOptions,
} from "@simple-api-stream/core";
import {
  BinaryToEventTransformStream,
  type BinaryToEventTransformStreamOptions,
} from "./BinaryToEventTransformStream.js";
import {
  EventToObjectTransformStream,
  type EventToObjectTransformStreamOptions,
} from "./EventToObjectTransformStream.js";

/**
 * Configuration options for `parseResponse`.
 */
export type ParseResponseOptions = ResponseToByteStreamOptions & {
  /** Options forwarded to `BinaryToEventTransformStream`. */
  parser?: BinaryToEventTransformStreamOptions
  /** Options forwarded to `EventToObjectTransformStream`. */
  object?: EventToObjectTransformStreamOptions
};

const MSGPACK_MEDIA_TYPES = new Set([
  "application/msgpack",
  "application/vnd.msgpack",
  "application/x-msgpack",
]);

function isMsgPackMediaType(mediaType: string | null): boolean {
  if (!mediaType) return false;
  return MSGPACK_MEDIA_TYPES.has(mediaType) || mediaType.endsWith("+msgpack");
}

/**
 * Validates a Fetch `Response` (checking MessagePack `Content-Type` by default) and streams
 * reconstructed JavaScript values of type `T`.
 * @param response Fetch `Response` (or compatible object) containing a MessagePack body.
 * @param options Optional response validation, parser, and object reconstruction options.
 */
export function parseResponse<T = unknown>(
  response: ResponseLike,
  options?: ParseResponseOptions,
): ReadableStream<T> {
  const objectOptions: EventToObjectTransformStreamOptions = {
    multiple: options?.parser?.multiple,
    ...options?.object,
  };
  return responseToByteStream(response, options, isMsgPackMediaType)
    .pipeThrough(new BinaryToEventTransformStream(options?.parser))
    .pipeThrough(new EventToObjectTransformStream<T>(objectOptions));
}
