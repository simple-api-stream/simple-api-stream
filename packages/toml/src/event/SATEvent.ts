import type { SATEventInterface } from "../event-interface/index.js";

/**
 * Base class for SAT (Simple API for TOML) event objects.
 */
export class SATEvent<T extends SATEventInterface["name"]> {
  name: T;
  /**
   * Creates a new `SATEvent`.
   * @param name Event name discriminant.
   */
  constructor(name: T) {
    this.name = name;
  }
}
