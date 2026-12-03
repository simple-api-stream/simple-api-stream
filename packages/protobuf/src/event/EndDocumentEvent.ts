import { EndDocumentEvent as BaseEndDocumentEvent } from "@simple-api-stream/core";
import type { EndDocumentSAPBEventInterface } from "../event-interface/index.js";

/**
 * Concrete SAPB event marking the end of a Protobuf document stream.
 */
export class EndDocumentEvent extends BaseEndDocumentEvent implements EndDocumentSAPBEventInterface {}
