import type {
  EndDocumentMultipartEventInterface,
  EndPartMultipartEventInterface,
  PartBodyMultipartEventInterface,
  PartHeaderMultipartEventInterface,
  StartDocumentMultipartEventInterface,
  StartPartMultipartEventInterface,
} from "../event-interface/index.js";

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
