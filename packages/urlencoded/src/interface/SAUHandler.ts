import type {
  EndDocumentSAUEventInterface,
  EntrySAUEventInterface,
  StartDocumentSAUEventInterface,
} from "../event-interface/index.js";

/**
 * Callback handler interface for consuming SAU (Simple API for URL-encoded) events via `BinaryToEventWritableStream`.
 */
export interface SAUHandler {
  onStartDocument?: (event: StartDocumentSAUEventInterface) => void
  onEndDocument?: (event: EndDocumentSAUEventInterface) => void
  onEntry?: (event: EntrySAUEventInterface) => void
  onError?: (error: unknown) => void
}
