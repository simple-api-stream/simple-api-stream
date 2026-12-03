import {
  ResponseStreamError,
  responseToByteStream,
  type ResponseLike,
  type ResponseToByteStreamOptions,
} from "@simple-api-stream/core";
import {
  BinaryToEventTransformStream,
  type BinaryToEventTransformStreamOptions,
} from "./BinaryToEventTransformStream.js";
import { EventToResponseTransformStream } from "./EventToResponseTransformStream.js";
import type { PartResponseMultipartEventInterface } from "./event-interface/index.js";
import { extractBoundary } from "./utils.js";

/**
 * Configuration options for `parseResponse`.
 */
export type ParseResponseOptions = ResponseToByteStreamOptions & {
  /** Override the multipart boundary instead of extracting it from `Content-Type`. */
  boundary?: string
  /** Options forwarded to `BinaryToEventTransformStream` (excluding `boundary` / `skipDocument`). */
  parser?: Omit<BinaryToEventTransformStreamOptions, "boundary" | "skipDocument">
};

function isMultipartMediaType(mediaType: string | null): boolean {
  return mediaType !== null && mediaType.startsWith("multipart/");
}

/**
 * Validates a Fetch `Response`, `Request`, or compatible `{ headers, body }` object
 * (checking `multipart/*` `Content-Type` and extracting `boundary` by default) and streams
 * each part as a `PartResponseEvent` (with `.response` and `await using` support).
 * @param response Fetch `Response`, `Request`, or compatible response-like object containing a multipart body.
 * @param options Configuration options for response validation, boundary override, and parser settings.
 */
export function parseResponse(
  response: ResponseLike,
  options?: ParseResponseOptions,
): ReadableStream<PartResponseMultipartEventInterface> {
  const byteStream = responseToByteStream(response, options, isMultipartMediaType);
  const contentType = response.headers.get("content-type");
  const boundary = options?.boundary ?? extractBoundary(contentType);
  if (!boundary) {
    throw new ResponseStreamError(
      `Missing multipart boundary in Content-Type: ${contentType ?? "(missing)"}`,
      { status: response.status ?? 0, contentType },
    );
  }

  return byteStream
    .pipeThrough(new BinaryToEventTransformStream({
      ...options?.parser,
      boundary,
      skipDocument: true,
    }))
    .pipeThrough(new EventToResponseTransformStream({ skipDocument: true })) as ReadableStream<PartResponseMultipartEventInterface>;
}
