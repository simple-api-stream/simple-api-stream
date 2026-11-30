import type { StartDocumentSAEventInterface } from "@simple-api-stream/core";

/**
 * SACB event emitted at the beginning of a CBOR document.
 */
export type StartDocumentSACBEventInterface = StartDocumentSAEventInterface<"cbor">;
