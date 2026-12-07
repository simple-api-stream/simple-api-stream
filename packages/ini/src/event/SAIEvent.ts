import type { SAIEventInterface } from "../event-interface/index.js";

/**
 * Base class for SAI (Simple API for INI) event objects.
 */
export class SAIEvent<T extends SAIEventInterface["name"]> {
  name: T;
  /**
   * Creates a new `SAIEvent`.
   * @param name Event name discriminant.
   */
  constructor(name: T) {
    this.name = name;
  }
}
