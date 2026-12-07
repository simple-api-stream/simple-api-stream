import {
  extractCharset,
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
  type EventToObjectArrayDuplicatesOptions,
  type EventToObjectAutoDuplicatesOptions,
  type EventToObjectEntriesDefaultOptions,
  type EventToObjectEntriesMappedOptions,
  type EventToObjectSingleDuplicatesOptions,
  type EventToObjectTransformStreamOptions,
  type EventToObjectUrlSearchParamsOptions,
  type UrlEncodedEntry,
  type UrlEncodedObject,
} from "./EventToObjectTransformStream.js";

type ParseResponseBaseOptions = ResponseToByteStreamOptions & {
  /** Options forwarded to `BinaryToEventTransformStream` (`encoding` defaults to `charset` from `Content-Type` or `"utf-8"`). */
  parser?: BinaryToEventTransformStreamOptions
};

/**
 * Configuration options for `parseResponse`.
 */
export type ParseResponseOptions<T = UrlEncodedEntry> = ParseResponseBaseOptions & {
  /** Options forwarded to `EventToObjectTransformStream` (`mode`, `duplicates`, `mapEntry`). */
  object?: EventToObjectTransformStreamOptions<T>
};

function isUrlEncodedMediaType(mediaType: string | null): boolean {
  return mediaType === "application/x-www-form-urlencoded";
}

/**
 * Validates a Fetch `Response`, `Request`, or compatible `{ headers, body }` object
 * (checking `application/x-www-form-urlencoded` `Content-Type` by default) and streams
 * `[key, value]` entries, `URLSearchParams`, or plain objects with mode-specific return types.
 *
 * @param response Fetch `Response`, `Request`, or compatible `{ headers, body }` object.
 * @param options Optional response validation, parser, and reconstruction options.
 */
export function parseResponse<T>(
  response: ResponseLike,
  options: ParseResponseBaseOptions & { object: EventToObjectEntriesMappedOptions<T> },
): ReadableStream<T>;
export function parseResponse(
  response: ResponseLike,
  options?: ParseResponseBaseOptions & { object?: EventToObjectEntriesDefaultOptions },
): ReadableStream<UrlEncodedEntry>;
export function parseResponse(
  response: ResponseLike,
  options: ParseResponseBaseOptions & { object: EventToObjectUrlSearchParamsOptions },
): ReadableStream<URLSearchParams>;
export function parseResponse(
  response: ResponseLike,
  options: ParseResponseBaseOptions & { object: EventToObjectArrayDuplicatesOptions },
): ReadableStream<Record<string, string[]>>;
export function parseResponse(
  response: ResponseLike,
  options: ParseResponseBaseOptions & { object: EventToObjectSingleDuplicatesOptions },
): ReadableStream<Record<string, string>>;
export function parseResponse(
  response: ResponseLike,
  options: ParseResponseBaseOptions & { object: EventToObjectAutoDuplicatesOptions },
): ReadableStream<UrlEncodedObject>;
export function parseResponse<T = UrlEncodedEntry>(
  response: ResponseLike,
  options?: ParseResponseOptions<T>,
): ReadableStream<T>;
export function parseResponse<T = UrlEncodedEntry>(
  response: ResponseLike,
  options?: ParseResponseOptions<T>,
): ReadableStream<T> {
  const byteStream = responseToByteStream(response, options, isUrlEncodedMediaType);
  const contentType = response.headers.get("content-type");
  const encoding = options?.parser?.encoding ?? extractCharset(contentType);
  const parserOptions: BinaryToEventTransformStreamOptions | undefined = encoding !== undefined
    ? { ...options?.parser, encoding }
    : options?.parser;
  return byteStream
    .pipeThrough(new BinaryToEventTransformStream(parserOptions))
    .pipeThrough(new EventToObjectTransformStream<T>(options?.object));
}
