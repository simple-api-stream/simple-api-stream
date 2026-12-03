import {
  parseMediaType,
  responseToTextStream,
  type ResponseLike,
  type ResponseToTextStreamOptions,
} from "@simple-api-stream/core";
import { TextToEventTransformStream } from "./TextToEventTransformStream.js";
import { EventToObjectTransformStream, type EventToObjectTransformStreamOptions } from "./EventToObjectTransformStream.js";

/**
 * Configuration options for `parseResponse`.
 */
export type ParseResponseOptions<T = Record<string, string>> = ResponseToTextStreamOptions & {
  /** Options forwarded to `TextToEventTransformStream`. */
  parser?: ConstructorParameters<typeof TextToEventTransformStream>[0]
  /** Options forwarded to `EventToObjectTransformStream`. */
  object?: EventToObjectTransformStreamOptions<T>
};

function isCSVMediaType(mediaType: string | null): boolean {
  if (!mediaType) return false;
  return (
    mediaType === "text/csv"
    || mediaType === "application/csv"
    || mediaType === "text/tab-separated-values"
  );
}

/**
 * Validates a Fetch `Response` (checking `Content-Type` by default) and streams reconstructed CSV row objects (or mapped `T` values).
 * Automatically uses `delimiter: "\t"` for `text/tab-separated-values` unless overridden via `options.parser.delimiter`.
 * @param response Fetch `Response` (or compatible response-like object) to read and parse.
 * @param options Optional response validation, parser, and object reconstruction options.
 */
export function parseResponse<T = Record<string, string>>(
  response: ResponseLike,
  options?: ParseResponseOptions<T>,
): ReadableStream<T> {
  const textStream = responseToTextStream(response, options, isCSVMediaType);
  const mediaType = parseMediaType(response.headers.get("content-type"));

  const parserOptions: ConstructorParameters<typeof TextToEventTransformStream>[0] = { ...options?.parser };
  if (parserOptions.delimiter === undefined && mediaType === "text/tab-separated-values") {
    parserOptions.delimiter = "\t";
  }

  return textStream
    .pipeThrough(new TextToEventTransformStream(parserOptions))
    .pipeThrough(new EventToObjectTransformStream<T>(options?.object));
}
