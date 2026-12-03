import type { EndArraySABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event marking the end of a BSON array.
 */
export class EndArrayEvent extends SABEvent<"endArray"> implements EndArraySABEventInterface {
  constructor() {
    super("endArray");
  }
}
