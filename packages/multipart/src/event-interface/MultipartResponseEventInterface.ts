import type { EndDocumentMultipartEventInterface } from "./EndDocumentMultipartEventInterface.js";
import type { PartResponseMultipartEventInterface } from "./PartResponseMultipartEventInterface.js";
import type { StartDocumentMultipartEventInterface } from "./StartDocumentMultipartEventInterface.js";

/**
 * Union of all Response-level (Type 2) multipart stream events.
 */
export type MultipartResponseEventInterface =
  | StartDocumentMultipartEventInterface
  | PartResponseMultipartEventInterface
  | EndDocumentMultipartEventInterface;
