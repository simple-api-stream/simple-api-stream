import type { StartPartMultipartEventInterface } from "../event-interface/index.js";
import { MultipartEvent } from "./MultipartEvent.js";

/**
 * Event class representing the start of a multipart part.
 */
export class StartPartEvent
  extends MultipartEvent<"startPart">
  implements StartPartMultipartEventInterface {
  constructor() {
    super("startPart");
  }
}
