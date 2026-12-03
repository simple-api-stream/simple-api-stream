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

function isBSONMediaType(mediaType: string | null): boolean {
  if (!mediaType) return false;
  return mediaType === "application/bson" || mediaType.endsWith("+bson");
}

/**
 * Validates a Fetch `Response`, `Request`, or compatible `{ headers, body }` object
 * (checking `application/bson` `Content-Type` by default) and streams reconstructed JavaScript objects of type `T`.
 *
 * @param response Fetch `Response`, `Request`, or compatible `{ headers, body }` object.
 * @param options Optional response validation, parser, and object reconstruction options.
 */
export function parseResponse<T = Record<string, unknown>>(
  response: ResponseLike,
  options?: ParseResponseOptions,
): ReadableStream<T> {
  const objectOptions: EventToObjectTransformStreamOptions = {
    multiple: options?.parser?.multiple,
    ...options?.object,
  };
  return responseToByteStream(response, options, isBSONMediaType)
    .pipeThrough(new BinaryToEventTransformStream(options?.parser))
    .pipeThrough(new EventToObjectTransformStream<T>(objectOptions));
}
