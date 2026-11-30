import type {
  EndArraySACBEventInterface,
  EndMapSACBEventInterface,
  StartArraySACBEventInterface,
  StartMapSACBEventInterface,
} from "./ContainerSACBEventInterface.js";
import type { EndDocumentSACBEventInterface } from "./EndDocumentSACBEventInterface.js";
import type { ErrorSACBEventInterface } from "./ErrorSACBEventInterface.js";
import type { StartDocumentSACBEventInterface } from "./StartDocumentSACBEventInterface.js";
import type { TagSACBEventInterface } from "./TagSACBEventInterface.js";
import type { ValueSACBEventInterface } from "./ValueSACBEventInterface.js";

/**
 * Union type of all SACB (Simple API for CBOR) event interfaces.
 */
export type SACBEventInterface
  = StartDocumentSACBEventInterface
    | EndDocumentSACBEventInterface
    | ErrorSACBEventInterface
    | StartArraySACBEventInterface
    | EndArraySACBEventInterface
    | StartMapSACBEventInterface
    | EndMapSACBEventInterface
    | TagSACBEventInterface
    | ValueSACBEventInterface;
