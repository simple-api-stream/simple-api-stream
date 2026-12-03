import type { StartDocumentSAEventInterface } from "@simple-api-stream/core";

/**
 * SAB event emitted at the beginning of a BSON document stream (`kind: "bson"`).
 */
export type StartDocumentSABEventInterface = StartDocumentSAEventInterface<"bson">;
