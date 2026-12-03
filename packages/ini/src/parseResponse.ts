import {
  responseToTextStream,
  type ResponseLike,
  type ResponseToTextStreamOptions,
} from "@simple-api-stream/core";
import { TextToEventTransformStream } from "./TextToEventTransformStream.js";
import { EventToObjectTransformStream, type INIObject } from "./EventToObjectTransformStream.js";

/**
 * Configuration options for `parseResponse`.
 */
export type ParseResponseOptions = ResponseToTextStreamOptions & {
  /** Options forwarded to `TextToEventTransformStream`. */
  parser?: ConstructorParameters<typeof TextToEventTransformStream>[0]
};

const INI_MEDIA_TYPES = new Set([
  "text/plain",
  "text/ini",
  "text/x-ini",
  "application/ini",
  "application/x-ini",
]);

function isINIMediaType(mediaType: string | null): boolean {
  if (!mediaType) return false;
  return INI_MEDIA_TYPES.has(mediaType);
}

/**
 * Validates a Fetch `Response` (checking `Content-Type` by default) and streams reconstructed INI objects of type `T`.
 * @param response Fetch `Response` (or compatible response-like object) to read and parse.
 * @param options Optional response validation and parser options.
 */
export function parseResponse<T = INIObject>(
  response: ResponseLike,
  options?: ParseResponseOptions,
): ReadableStream<T> {
  return responseToTextStream(response, options, isINIMediaType)
    .pipeThrough(new TextToEventTransformStream(options?.parser))
    .pipeThrough(new EventToObjectTransformStream<T>());
}
