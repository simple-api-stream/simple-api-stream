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
export type ParseResponseOptions = ResponseToTextStreamOptions & {
  /** Options forwarded to `TextToEventTransformStream`. */
  parser?: ConstructorParameters<typeof TextToEventTransformStream>[0]
  /** Options forwarded to `EventToObjectTransformStream`. */
  object?: Partial<EventToObjectTransformStreamOptions>
};

function isJsonSeqMediaType(mediaType: string): boolean {
  return mediaType === "application/json-seq" || mediaType.endsWith("+json-seq");
}

const NDJSON_MEDIA_TYPES = new Set([
  "application/x-ndjson",
  "application/ndjson",
  "application/x-nd-json",
  "application/nd-json",
  "application/jsonl",
  "application/x-jsonl",
  "application/jsonlines",
  "application/json-lines",
]);

function isNdjsonMediaType(mediaType: string): boolean {
  return NDJSON_MEDIA_TYPES.has(mediaType) || mediaType.endsWith("+ndjson") || mediaType.endsWith("+jsonl");
}

function isJSONMediaType(mediaType: string | null): boolean {
  if (!mediaType) return false;
  return (
    mediaType === "application/json"
    || mediaType === "text/json"
    || mediaType.endsWith("+json")
    || isJsonSeqMediaType(mediaType)
    || isNdjsonMediaType(mediaType)
  );
}

/**
 * Validates a Fetch `Response` (checking `Content-Type` by default) and streams parsed JavaScript values of type `T`.
 * Automatically enables `multiple: "json-seq"` for `application/json-seq` / `*+json-seq` and `multiple: true` for
 * NDJSON/JSONL media types unless overridden via `options.parser.multiple`.
 * @param response The response-like object to validate and parse.
 * @param options Optional response validation, decoding, parser, and object reconstruction options.
 */
export function parseResponse<T = unknown>(
  response: ResponseLike,
  options?: ParseResponseOptions,
): ReadableStream<T> {
  const textStream = responseToTextStream(response, options, isJSONMediaType);
  const mediaType = parseMediaType(response.headers.get("content-type"));

  const baseParser = options?.parser;
  let parserOptions: ConstructorParameters<typeof TextToEventTransformStream>[0];
  if (baseParser?.multiple !== undefined) {
    parserOptions = baseParser;
  }
  else if (mediaType && isJsonSeqMediaType(mediaType)) {
    parserOptions = { ...baseParser, multiple: "json-seq" };
  }
  else if (mediaType && isNdjsonMediaType(mediaType)) {
    parserOptions = { ...baseParser, multiple: true };
  }
  else {
    parserOptions = baseParser;
  }

  const objectOptions: Partial<EventToObjectTransformStreamOptions> = {
    multiple: options?.object?.multiple ?? Boolean(parserOptions?.multiple),
  };

  return textStream
    .pipeThrough(new TextToEventTransformStream(parserOptions))
    .pipeThrough(new EventToObjectTransformStream<T>(objectOptions));
}
