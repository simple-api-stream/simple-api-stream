import { EndDocumentEvent as BaseEndDocumentEvent } from "@simple-api-stream/core";
import type { EndDocumentSAUEventInterface } from "../event-interface/index.js";

/**
 * Concrete SAU event marking the end of an `application/x-www-form-urlencoded` document stream.
 */
export class EndDocumentEvent extends BaseEndDocumentEvent implements EndDocumentSAUEventInterface {}
