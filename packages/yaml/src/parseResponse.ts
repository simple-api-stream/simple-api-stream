import {
  responseToTextStream,
  type ResponseLike,
  type ResponseToTextStreamOptions,
} from "@simple-api-stream/core";
import { EventToObjectTransformStream, type EventToObjectTransformStreamOptions } from "./EventToObjectTransformStream.js";
import { TextToEventTransformStream } from "./TextToEventTransformStream.js";

/**
 * Configuration options for `parseResponse`.
 */
export type ParseResponseOptions = ResponseToTextStreamOptions & {
  /** Options forwarded to `TextToEventTransformStream`. */
  parser?: ConstructorParameters<typeof TextToEventTransformStream>[0]
  /** Options forwarded to `EventToObjectTransformStream`. */
  object?: EventToObjectTransformStreamOptions
};

const YAML_MEDIA_TYPES = new Set([
  "application/yaml",
  "text/yaml",
  "application/x-yaml",
  "text/x-yaml",
]);

function isYAMLMediaType(mediaType: string | null): boolean {
  if (!mediaType) return false;
  return YAML_MEDIA_TYPES.has(mediaType);
}

/**
 * Validates a Fetch `Response` (checking `Content-Type` by default) and streams reconstructed YAML values of type `T`.
 */
export function parseResponse<T = unknown>(
  response: ResponseLike,
  options?: ParseResponseOptions,
): ReadableStream<T> {
  return responseToTextStream(response, options, isYAMLMediaType)
    .pipeThrough(new TextToEventTransformStream(options?.parser))
    .pipeThrough(new EventToObjectTransformStream<T>(options?.object));
}
