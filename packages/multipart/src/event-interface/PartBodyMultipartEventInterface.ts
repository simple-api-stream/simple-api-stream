/**
 * Event emitted for the streaming body of a multipart part.
 * Disposing via `await using` drains any unread bytes up to the next boundary.
 */
export interface PartBodyMultipartEventInterface extends AsyncDisposable {
  name: "partBody"
  body: ReadableStream<Uint8Array<ArrayBuffer>>
}
