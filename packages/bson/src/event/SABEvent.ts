import type { SABEventInterface } from "../event-interface/index.js";

/**
 * Base event class for all SAB (Simple API for BSON) events.
 */
export class SABEvent<T extends SABEventInterface["name"]> {
  name: T;
  /**
   * Creates a new `SABEvent`.
   * @param name Event name discriminant.
   */
  constructor(name: T) {
    this.name = name;
  }
}
