import type { EndDocumentTarEventInterface } from "./EndDocumentTarEventInterface.js";
import type { EntryTarEventInterface } from "./EntryTarEventInterface.js";
import type { StartDocumentTarEventInterface } from "./StartDocumentTarEventInterface.js";

/**
 * Union type of all TAR stream event interfaces.
 */
export type TarEventInterface
  = StartDocumentTarEventInterface
    | EndDocumentTarEventInterface
    | EntryTarEventInterface;
