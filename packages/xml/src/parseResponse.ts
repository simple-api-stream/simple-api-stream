import {
  responseToTextStream,
  type ResponseLike,
  type ResponseToTextStreamOptions,
} from "@simple-api-stream/core";
import type { XMLDocumentNode } from "./node.js";
import { EventToObjectTransformStream, type EventToObjectTransformStreamOptions } from "./EventToObjectTransformStream.js";
import { TextToEventTransformStream } from "./TextToEventTransformStream.js";

/**
 * Configuration options for `parseResponse`.
 */
export type ParseResponseOptions<T = XMLDocumentNode> = ResponseToTextStreamOptions & {
  /** Options forwarded to `TextToEventTransformStream`. */
  parser?: ConstructorParameters<typeof TextToEventTransformStream>[0]
  /** Options forwarded to `EventToObjectTransformStream`. */
  object?: EventToObjectTransformStreamOptions<T>
};

function isXMLMediaType(mediaType: string | null): boolean {
  if (!mediaType) return false;
  return (
    mediaType === "application/xml"
    || mediaType === "text/xml"
    || mediaType.endsWith("+xml")
  );
}

/**
 * Validates a Fetch `Response` (checking `Content-Type` by default) and streams reconstructed `XMLDocumentNode` trees (or mapped `T` values).
 * @param response The response-like object to validate and parse.
 * @param options Optional response validation, decoding, parser, and object reconstruction options.
 */
export function parseResponse<T = XMLDocumentNode>(
  response: ResponseLike,
  options?: ParseResponseOptions<T>,
): ReadableStream<T> {
  return responseToTextStream(response, options, isXMLMediaType)
    .pipeThrough(new TextToEventTransformStream(options?.parser))
    .pipeThrough(new EventToObjectTransformStream<T>(options?.object));
}
