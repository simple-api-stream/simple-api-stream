import type {
  EndDocumentMultipartEventInterface,
  EndPartMultipartEventInterface,
  PartBodyMultipartEventInterface,
  PartHeaderMultipartEventInterface,
  StartDocumentMultipartEventInterface,
  StartPartMultipartEventInterface,
} from "../event-interface/index.js";

/**
 * Body input accepted by `MultipartResolver.partBody`.
 */
export type MultipartBodyInput =
  | ReadableStream<Uint8Array<ArrayBuffer>>
  | Uint8Array
  | string
  | Blob;

/**
 * Callback interface for consuming Type 1 multipart events via `BinaryToEventWritableStream`.
 * Callbacks may be synchronous or async; `onPartBody` is automatically followed by disposing
 * any unread bytes in the part body before advancing to the next event.
 */
export interface MultipartHandler {
  onStartDocument?: (event: StartDocumentMultipartEventInterface) => void | Promise<void>
  onEndDocument?: (event: EndDocumentMultipartEventInterface) => void | Promise<void>
  onStartPart?: (event: StartPartMultipartEventInterface) => void | Promise<void>
  onPartHeader?: (event: PartHeaderMultipartEventInterface) => void | Promise<void>
  onPartBody?: (event: PartBodyMultipartEventInterface) => void | Promise<void>
  onEndPart?: (event: EndPartMultipartEventInterface) => void | Promise<void>
}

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
