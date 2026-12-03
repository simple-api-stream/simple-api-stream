import type { EndPartMultipartEventInterface } from "../event-interface/index.js";
import { MultipartEvent } from "./MultipartEvent.js";

/**
 * Event class representing the end of a multipart part.
 */
export class EndPartEvent
  extends MultipartEvent<"endPart">
  implements EndPartMultipartEventInterface {
  constructor() {
    super("endPart");
  }
}
