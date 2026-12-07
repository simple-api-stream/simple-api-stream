import type {
  EndDocumentTarEventInterface,
  EntryTarEventInterface,
  StartDocumentTarEventInterface,
} from "../event-interface/index.js";

/**
 * Callback handler interface for consuming TAR stream events via `BinaryToEventWritableStream`.
 */
export interface TarHandler {
  onStartDocument?: (event: StartDocumentTarEventInterface) => void | Promise<void>
  onEntry?: (event: EntryTarEventInterface) => void | Promise<void>
  onEndDocument?: (event: EndDocumentTarEventInterface) => void | Promise<void>
  onError?: (error: unknown) => void
}
