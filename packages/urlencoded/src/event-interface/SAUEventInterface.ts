import type { EndDocumentSAUEventInterface } from "./EndDocumentSAUEventInterface.js";
import type { EntrySAUEventInterface } from "./EntrySAUEventInterface.js";
import type { StartDocumentSAUEventInterface } from "./StartDocumentSAUEventInterface.js";

/**
 * Union type of all SAU (Simple API for URL-encoded) event interfaces.
 */
export type SAUEventInterface
  = StartDocumentSAUEventInterface
    | EndDocumentSAUEventInterface
    | EntrySAUEventInterface;
