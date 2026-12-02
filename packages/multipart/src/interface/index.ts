/**
 * Body input accepted by `MultipartResolver.partBody`.
 */
export type MultipartBodyInput =
  | ReadableStream<Uint8Array<ArrayBuffer>>
  | Uint8Array
  | string
  | Blob;

/**
 * Imperative event resolver interface for programmatically emitting multipart events.
 */
export interface MultipartResolver {
  startDocument(): void
  endDocument(): void
  startPart(): void
  partHeader(key: string, value: string): void
  partBody(body: MultipartBodyInput): void
  endPart(): void
  partResponse(response: Response): void
  close(): void
}
