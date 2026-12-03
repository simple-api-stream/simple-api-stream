/**
 * Structural input accepted by `responseToByteStream`, `responseToTextStream`, and `parseResponse`.
 * Satisfied by Fetch `Response`, Fetch `Request`, and any object providing `headers` and `body`.
 */
export type ResponseLike = {
  readonly headers: Pick<Headers, "get">
  readonly body: ReadableStream<Uint8Array<ArrayBuffer>> | null
  readonly ok?: boolean
  readonly status?: number
  readonly statusText?: string
};

/**
 * Matcher controlling how `Content-Type` headers are validated:
 * - `true`: use the format's default `Content-Type` matcher (no-op when no default matcher is supplied)
 * - `false`: disable `Content-Type` validation
 * - `RegExp`: test against the raw `Content-Type` header value
 * - `(contentType: string | null) => boolean`: custom validation predicate
 */
export type ContentTypeMatcher = boolean | RegExp | ((contentType: string | null) => boolean);

/**
 * Configuration options for `responseToByteStream`.
 */
export type ResponseToByteStreamOptions = {
  /** When `true`, throws `ResponseStreamError` if `!response.ok` (default: `false`). */
  checkOk?: boolean
  /** Validate the `Content-Type` header (`false` disables validation). */
  checkContentType?: ContentTypeMatcher
};

/**
 * Configuration options for `responseToTextStream`.
 */
export type ResponseToTextStreamOptions = ResponseToByteStreamOptions & {
  /** Character encoding passed to `TextDecoderStream` (defaults to `charset` from `Content-Type`, or `"utf-8"`). */
  encoding?: string
  /** Options forwarded to `TextDecoderStream` (`fatal`, `ignoreBOM`). */
  decoder?: TextDecoderOptions
};

/**
 * Error thrown when a Fetch `Response` fails validation (`checkOk`, `checkContentType`, or missing `body`).
 */
export class ResponseStreamError extends Error {
  status: number;
  contentType: string | null;

  /**
   * Creates a new `ResponseStreamError`.
   * @param message The error message.
   * @param info Response metadata containing the HTTP status code and `Content-Type` header.
   * @param options Standard `ErrorOptions` (such as `cause`).
   */
  constructor(
    message: string,
    info: { status: number, contentType: string | null },
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "ResponseStreamError";
    this.status = info.status;
    this.contentType = info.contentType;
  }
}

/**
 * Extracts the lowercased media type (before any `;` parameters) from a `Content-Type` header value.
 * @param contentType The raw `Content-Type` header value, or `null`.
 */
export function parseMediaType(contentType: string | null): string | null {
  if (!contentType) return null;
  const semi = contentType.indexOf(";");
  const mediaType = (semi === -1 ? contentType : contentType.slice(0, semi)).trim().toLowerCase();
  return mediaType.length > 0 ? mediaType : null;
}

const CHARSET_REGEX = /;\s*charset\s*=\s*(?:"([^"]+)"|([^\s;]+))/i;

/**
 * Extracts the `charset` parameter from a `Content-Type` header value, if present.
 * @param contentType The raw `Content-Type` header value, or `null`.
 */
export function extractCharset(contentType: string | null): string | undefined {
  if (!contentType) return undefined;
  const match = CHARSET_REGEX.exec(contentType);
  const value = (match?.[1] ?? match?.[2])?.trim();
  return value && value.length > 0 ? value : undefined;
}

/**
 * Validates a Fetch `Response`, `Request`, or compatible `{ headers, body }` object
 * and returns its binary body as a `ReadableStream<Uint8Array>`.
 * @param response The response-like object to validate and stream.
 * @param options Optional validation options.
 * @param defaultContentTypeMatcher Optional default predicate for validating the parsed media type when `checkContentType` is enabled.
 */
export function responseToByteStream(
  response: ResponseLike,
  options?: ResponseToByteStreamOptions,
  defaultContentTypeMatcher?: (mediaType: string | null) => boolean,
): ReadableStream<Uint8Array<ArrayBuffer>> {
  const contentType = response.headers.get("content-type");
  const status = response.status ?? 0;
  const info = { status, contentType };

  if (options?.checkOk && response.ok === false) {
    const statusText = response.statusText ? ` ${response.statusText}` : "";
    throw new ResponseStreamError(`Response is not ok: ${status}${statusText}`, info);
  }

  const check = options?.checkContentType ?? (defaultContentTypeMatcher !== undefined);
  if (check === true) {
    if (defaultContentTypeMatcher && !defaultContentTypeMatcher(parseMediaType(contentType))) {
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

  if (response.body === null) {
    throw new ResponseStreamError("Response body is null", info);
  }

  return response.body;
}

/**
 * Validates a Fetch `Response`, `Request`, or compatible `{ headers, body }` object
 * and decodes its body stream into a `ReadableStream<string>` using `TextDecoderStream`.
 * @param response The response-like object to validate and decode.
 * @param options Optional validation and text decoding options.
 * @param defaultContentTypeMatcher Optional default predicate for validating the parsed media type when `checkContentType` is enabled.
 */
export function responseToTextStream(
  response: ResponseLike,
  options?: ResponseToTextStreamOptions,
  defaultContentTypeMatcher?: (mediaType: string | null) => boolean,
): ReadableStream<string> {
  const body = responseToByteStream(response, options, defaultContentTypeMatcher);
  const contentType = response.headers.get("content-type");
  const encoding = options?.encoding ?? extractCharset(contentType) ?? "utf-8";
  return body.pipeThrough(new TextDecoderStream(encoding, options?.decoder));
}
