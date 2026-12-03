import { EndDocumentEvent as BaseEndDocumentEvent } from "@simple-api-stream/core";
import type { EndDocumentSABEventInterface } from "../event-interface/index.js";

/**
 * Concrete SAB event marking the end of a BSON document stream.
 */
export class EndDocumentEvent extends BaseEndDocumentEvent implements EndDocumentSABEventInterface {}
