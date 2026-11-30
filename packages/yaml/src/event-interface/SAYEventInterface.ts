import type { AliasSAYEventInterface } from "./AliasSAYEventInterface.js";
import type { CommentSAYEventInterface } from "./CommentSAYEventInterface.js";
import type { EndArraySAYEventInterface } from "./EndArraySAYEventInterface.js";
import type { EndDocumentSAYEventInterface } from "./EndDocumentSAYEventInterface.js";
import type { EndMapSAYEventInterface } from "./EndMapSAYEventInterface.js";
import type { KeySAYEventInterface } from "./KeySAYEventInterface.js";
import type { ScalarSAYEventInterface } from "./ScalarSAYEventInterface.js";
import type { StartArraySAYEventInterface } from "./StartArraySAYEventInterface.js";
import type { StartDocumentSAYEventInterface } from "./StartDocumentSAYEventInterface.js";
import type { StartMapSAYEventInterface } from "./StartMapSAYEventInterface.js";

/**
 * Union type of all SAY (Simple API for YAML) event interfaces.
 */
export type SAYEventInterface
  = StartDocumentSAYEventInterface
    | EndDocumentSAYEventInterface
    | CommentSAYEventInterface
    | StartMapSAYEventInterface
    | EndMapSAYEventInterface
    | StartArraySAYEventInterface
    | EndArraySAYEventInterface
    | KeySAYEventInterface
    | ScalarSAYEventInterface
    | AliasSAYEventInterface;
