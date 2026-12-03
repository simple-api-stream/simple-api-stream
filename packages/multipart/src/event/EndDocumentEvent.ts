import { EndDocumentEvent as BaseEndDocumentEvent } from "@simple-api-stream/core";
import type { EndDocumentMultipartEventInterface } from "../event-interface/index.js";

/**
 * Event class representing the end of a multipart stream.
 */
export class EndDocumentEvent
  extends BaseEndDocumentEvent
  implements EndDocumentMultipartEventInterface {
  async [Symbol.asyncDispose](): Promise<void> {}
}
