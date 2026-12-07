import type { SAUEventInterface } from "../event-interface/index.js";

/**
 * Base class for SAU (Simple API for URL-encoded) event objects.
 */
export class SAUEvent<T extends SAUEventInterface["name"]> {
  name: T;
  /**
   * Creates a new `SAUEvent`.
   * @param name Event name discriminant.
   */
  constructor(name: T) {
    this.name = name;
  }
}
