import type { EndDocumentTarEventInterface } from "../event-interface/index.js";
import { TarEvent } from "./TarEvent.js";

/**
 * Concrete event marking the end of a TAR archive stream.
 */
export class EndDocumentEvent
  extends TarEvent<"endDocument">
  implements EndDocumentTarEventInterface {
  constructor() {
    super("endDocument");
  }
}
