import type { EndDocumentSAEventInterface } from "@simple-api-stream/core";

/**
 * SACB event emitted at the end of a CBOR document.
 */
export interface EndDocumentSACBEventInterface extends EndDocumentSAEventInterface {
  name: "endDocument"
}
