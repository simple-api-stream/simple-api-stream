import {
  ResponseStreamError,
  parseMediaType,
  responseToByteStream,
  type ContentTypeMatcher,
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

/**
 * Configuration options for `parseRequest`.
 */
export type ParseRequestOptions = {
  /** Validate the `Content-Type` header (`false` disables validation; defaults to `multipart/*`). */
  checkContentType?: ContentTypeMatcher
  /** Override the multipart boundary instead of extracting it from `Content-Type`. */
  boundary?: string
  /** Options forwarded to `BinaryToEventTransformStream` (excluding `boundary` / `skipDocument`). */
  parser?: Omit<BinaryToEventTransformStreamOptions, "boundary" | "skipDocument">
};

function isMultipartMediaType(mediaType: string | null): boolean {
  return mediaType !== null && mediaType.startsWith("multipart/");
}

function resolveBoundary(
  contentType: string | null,
  override: string | undefined,
  status: number,
): string {
  const boundary = override ?? extractBoundary(contentType);
  if (!boundary) {
    throw new ResponseStreamError(
      `Missing multipart boundary in Content-Type: ${contentType ?? "(missing)"}`,
      { status, contentType },
    );
  }
  return boundary;
}

/**
 * Validates a Fetch `Response` (checking `multipart/*` `Content-Type` and extracting `boundary`
 * by default) and streams each part as a `PartResponseEvent` (with `.response` and `await using` support).
 */
export function parseResponse(
  response: Response,
  options?: ParseResponseOptions,
): ReadableStream<PartResponseMultipartEventInterface> {
  const byteStream = responseToByteStream(response, options, isMultipartMediaType);
  const boundary = resolveBoundary(
    response.headers.get("content-type"),
    options?.boundary,
    response.status,
  );

  return byteStream
    .pipeThrough(new BinaryToEventTransformStream({
      ...options?.parser,
      boundary,
      skipDocument: true,
    }))
    .pipeThrough(new EventToResponseTransformStream({ skipDocument: true })) as ReadableStream<PartResponseMultipartEventInterface>;
}

/**
 * Validates a Fetch `Request` (checking `multipart/*` `Content-Type` and extracting `boundary`
 * by default) and streams each part as a `PartResponseEvent` (with `.response` and `await using` support).
 */
export function parseRequest(
  request: Request,
  options?: ParseRequestOptions,
): ReadableStream<PartResponseMultipartEventInterface> {
  const contentType = request.headers.get("content-type");
  const info = { status: 0, contentType };

  const check = options?.checkContentType ?? true;
  if (check === true) {
    if (!isMultipartMediaType(parseMediaType(contentType))) {
      throw new ResponseStreamError(`Unexpected Content-Type: ${contentType ?? "(missing)"}`, info);
    }
  }
  else if (check instanceof RegExp) {
    if (!contentType || !check.test(contentType)) {
      throw new ResponseStreamError(`Unexpected Content-Type: ${contentType ?? "(missing)"}`, info);
    }
  }
  else if (typeof check === "function") {
    if (!check(contentType)) {
      throw new ResponseStreamError(`Unexpected Content-Type: ${contentType ?? "(missing)"}`, info);
    }
  }

  if (request.body === null) {
    throw new ResponseStreamError("Request body is null", info);
  }

  const boundary = resolveBoundary(contentType, options?.boundary, 0);

  return request.body
    .pipeThrough(new BinaryToEventTransformStream({
      ...options?.parser,
      boundary,
      skipDocument: true,
    }))
    .pipeThrough(new EventToResponseTransformStream({ skipDocument: true })) as ReadableStream<PartResponseMultipartEventInterface>;
}
