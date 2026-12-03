import {
  parseMediaType,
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

function isCBORMediaType(mediaType: string | null): boolean {
  if (!mediaType) return false;
  return mediaType === "application/cbor"
    || mediaType === "application/cbor-seq"
    || mediaType.endsWith("+cbor");
}

/**
 * Validates a Fetch `Response` (checking CBOR `Content-Type` by default) and streams
 * reconstructed JavaScript values of type `T`.
 * Automatically enables `multiple: true` for `application/cbor-seq` responses unless explicitly overridden.
 * @param response Fetch `Response` (or compatible object) containing a CBOR body.
 * @param options Optional response validation, parser, and object reconstruction options.
 */
export function parseResponse<T = unknown>(
  response: ResponseLike,
  options?: ParseResponseOptions,
): ReadableStream<T> {
  const byteStream = responseToByteStream(response, options, isCBORMediaType);
  const mediaType = parseMediaType(response.headers.get("content-type"));
  const autoMultiple = mediaType === "application/cbor-seq";

  const parserOptions: BinaryToEventTransformStreamOptions = {
    multiple: autoMultiple,
    ...options?.parser,
  };
  const objectOptions: EventToObjectTransformStreamOptions = {
    multiple: parserOptions.multiple,
    ...options?.object,
  };

  return byteStream
    .pipeThrough(new BinaryToEventTransformStream(parserOptions))
    .pipeThrough(new EventToObjectTransformStream<T>(objectOptions));
}
