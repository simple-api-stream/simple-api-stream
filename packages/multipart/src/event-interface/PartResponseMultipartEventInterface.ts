/**
 * Event emitted by `EventToResponseTransformStream` (and `parseResponse` / `parseRequest`)
 * wrapping a part's headers and streaming body as a standard Fetch `Response`.
 * Disposing via `await using` drains any unread bytes up to the next boundary.
 */
export interface PartResponseMultipartEventInterface extends AsyncDisposable {
  name: "partResponse"
  response: Response
  headers: Headers
  fieldName?: string
  filename?: string
  contentType?: string
}
