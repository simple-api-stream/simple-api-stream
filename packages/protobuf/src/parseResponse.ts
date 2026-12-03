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
  type ProtobufMessage,
} from "./EventToObjectTransformStream.js";

/**
 * Configuration options for `parseResponse`.
 */
export type ParseResponseOptions = ResponseToByteStreamOptions & {
  /** Options forwarded to `BinaryToEventTransformStream`. */
  parser?: BinaryToEventTransformStreamOptions
};

const PROTOBUF_MEDIA_TYPES = new Set([
  "application/protobuf",
  "application/x-protobuf",
  "application/vnd.google.protobuf",
]);

function isProtobufMediaType(mediaType: string | null): boolean {
  if (!mediaType) return false;
  return PROTOBUF_MEDIA_TYPES.has(mediaType) || mediaType.endsWith("+protobuf");
}

/**
 * Validates a Fetch `Response`, `Request`, or compatible `{ headers, body }` object
 * (checking Protobuf `Content-Type` by default) and streams reconstructed `ProtobufMessage` objects.
 *
 * @param response Fetch `Response`, `Request`, or compatible `{ headers, body }` object.
 * @param options Optional response validation and parser options.
 */
export function parseResponse<T = ProtobufMessage>(
  response: ResponseLike,
  options?: ParseResponseOptions,
): ReadableStream<T> {
  return responseToByteStream(response, options, isProtobufMediaType)
    .pipeThrough(new BinaryToEventTransformStream(options?.parser))
    .pipeThrough(new EventToObjectTransformStream<T>());
}
