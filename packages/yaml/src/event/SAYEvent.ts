import type { SAYEventInterface } from "../event-interface/index.js";

/**
 * Base class for SAY (Simple API for YAML) event objects.
 */
export class SAYEvent<T extends SAYEventInterface["name"]> {
  name: T;
  /**
   * Creates a new `SAYEvent`.
   * @param name Event name discriminant.
   */
  constructor(name: T) {
    this.name = name;
  }
}
