import type { EndDocumentMultipartEventInterface } from "../event-interface/index.js";
import { MultipartEvent } from "./MultipartEvent.js";

/**
 * Event class representing the end of a multipart stream.
 */
export class EndDocumentEvent
  extends MultipartEvent<"endDocument">
  implements EndDocumentMultipartEventInterface {
  constructor() {
    super("endDocument");
  }
}
