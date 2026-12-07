import type { SAPBEventInterface } from "../event-interface/index.js";

/**
 * Base event class for all SAPB (Simple API for Protobuf Wire Format) events.
 */
export class SAPBEvent<T extends SAPBEventInterface["name"]> {
  name: T;
  /**
   * Creates a new `SAPBEvent`.
   * @param name Event name discriminant.
   */
  constructor(name: T) {
    this.name = name;
  }
}
