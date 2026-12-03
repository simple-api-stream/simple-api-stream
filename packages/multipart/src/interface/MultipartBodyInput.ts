/**
 * Body input accepted by `MultipartResolver.partBody`.
 */
export type MultipartBodyInput =
  | ReadableStream<Uint8Array<ArrayBuffer>>
  | Uint8Array
  | string
  | Blob;
