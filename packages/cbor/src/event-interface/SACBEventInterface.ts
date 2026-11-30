import type { EndArraySACBEventInterface } from "./EndArraySACBEventInterface.js";
import type { EndDocumentSACBEventInterface } from "./EndDocumentSACBEventInterface.js";
import type { EndMapSACBEventInterface } from "./EndMapSACBEventInterface.js";
import type { ErrorSACBEventInterface } from "./ErrorSACBEventInterface.js";
import type { StartArraySACBEventInterface } from "./StartArraySACBEventInterface.js";
import type { StartDocumentSACBEventInterface } from "./StartDocumentSACBEventInterface.js";
import type { StartMapSACBEventInterface } from "./StartMapSACBEventInterface.js";
import type { TagSACBEventInterface } from "./TagSACBEventInterface.js";
import type { ValueSACBEventInterface } from "./ValueSACBEventInterface.js";

/**
 * Union type of all SACB (Simple API for CBOR) event interfaces.
 */
export type SACBEventInterface =
  | StartDocumentSACBEventInterface
  | EndDocumentSACBEventInterface
  | ErrorSACBEventInterface
  | StartArraySACBEventInterface
  | EndArraySACBEventInterface
  | StartMapSACBEventInterface
  | EndMapSACBEventInterface
  | TagSACBEventInterface
  | ValueSACBEventInterface;
