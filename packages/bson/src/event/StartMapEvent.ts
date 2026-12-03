import type { StartMapSABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event marking the start of a BSON document (map).
 */
export class StartMapEvent extends SABEvent<"startMap"> implements StartMapSABEventInterface {
  constructor() {
    super("startMap");
  }
}
