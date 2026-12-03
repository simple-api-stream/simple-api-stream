import {
  responseToTextStream,
  type ResponseLike,
  type ResponseToTextStreamOptions,
} from "@simple-api-stream/core";
import { EventToObjectTransformStream } from "./EventToObjectTransformStream.js";
import { TextToEventTransformStream } from "./TextToEventTransformStream.js";

/**
 * Configuration options for `parseResponse`.
 */
export type ParseResponseOptions = ResponseToTextStreamOptions & {
  /** Options forwarded to `TextToEventTransformStream`. */
  parser?: ConstructorParameters<typeof TextToEventTransformStream>[0]
};

function isTOMLMediaType(mediaType: string | null): boolean {
  if (!mediaType) return false;
  return mediaType === "application/toml" || mediaType === "text/toml";
}

/**
 * Validates a Fetch `Response` (checking `Content-Type` by default) and streams reconstructed TOML table objects of type `T`.
 * @param response Fetch `Response` (or compatible response-like object) to read and parse.
 * @param options Optional response validation and parser options.
 */
export function parseResponse<T = Record<string, unknown>>(
  response: ResponseLike,
  options?: ParseResponseOptions,
): ReadableStream<T> {
  return responseToTextStream(response, options, isTOMLMediaType)
    .pipeThrough(new TextToEventTransformStream(options?.parser))
    .pipeThrough(new EventToObjectTransformStream<T>());
}
