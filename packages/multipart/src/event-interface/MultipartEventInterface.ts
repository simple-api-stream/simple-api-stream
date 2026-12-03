import type { EndDocumentMultipartEventInterface } from "./EndDocumentMultipartEventInterface.js";
import type { EndPartMultipartEventInterface } from "./EndPartMultipartEventInterface.js";
import type { PartBodyMultipartEventInterface } from "./PartBodyMultipartEventInterface.js";
import type { PartHeaderMultipartEventInterface } from "./PartHeaderMultipartEventInterface.js";
import type { StartDocumentMultipartEventInterface } from "./StartDocumentMultipartEventInterface.js";
import type { StartPartMultipartEventInterface } from "./StartPartMultipartEventInterface.js";

/**
 * Union of all low-level (Type 1) multipart stream events.
 */
export type MultipartEventInterface =
  | StartDocumentMultipartEventInterface
  | StartPartMultipartEventInterface
  | PartHeaderMultipartEventInterface
  | PartBodyMultipartEventInterface
  | EndPartMultipartEventInterface
  | EndDocumentMultipartEventInterface;
