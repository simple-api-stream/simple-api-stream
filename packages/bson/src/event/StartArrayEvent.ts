import type { StartArraySABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event marking the start of a BSON array.
 */
export class StartArrayEvent extends SABEvent<"startArray"> implements StartArraySABEventInterface {
  constructor() {
    super("startArray");
  }
}
