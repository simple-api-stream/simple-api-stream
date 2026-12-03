import type { StartDocumentSAEventInterface } from "@simple-api-stream/core";

/**
 * SAPB event emitted at the beginning of a Protobuf document stream (`kind: "protobuf"`).
 */
export type StartDocumentSAPBEventInterface = StartDocumentSAEventInterface<"protobuf">;
