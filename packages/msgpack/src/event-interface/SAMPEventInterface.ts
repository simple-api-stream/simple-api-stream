import type { EndArraySAMPEventInterface } from "./EndArraySAMPEventInterface.js";
import type { EndDocumentSAMPEventInterface } from "./EndDocumentSAMPEventInterface.js";
import type { EndMapSAMPEventInterface } from "./EndMapSAMPEventInterface.js";
import type { ErrorSAMPEventInterface } from "./ErrorSAMPEventInterface.js";
import type { StartArraySAMPEventInterface } from "./StartArraySAMPEventInterface.js";
import type { StartDocumentSAMPEventInterface } from "./StartDocumentSAMPEventInterface.js";
import type { StartMapSAMPEventInterface } from "./StartMapSAMPEventInterface.js";
import type { ValueSAMPEventInterface } from "./ValueSAMPEventInterface.js";

/**
 * Union type of all SAMP (Simple API for MessagePack) event interfaces.
 */
export type SAMPEventInterface =
  | StartDocumentSAMPEventInterface
  | EndDocumentSAMPEventInterface
  | ErrorSAMPEventInterface
  | StartArraySAMPEventInterface
  | EndArraySAMPEventInterface
  | StartMapSAMPEventInterface
  | EndMapSAMPEventInterface
  | ValueSAMPEventInterface;
