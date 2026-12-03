import type { EndMapSABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event marking the end of a BSON document (map).
 */
export class EndMapEvent extends SABEvent<"endMap"> implements EndMapSABEventInterface {
  constructor() {
    super("endMap");
  }
}
