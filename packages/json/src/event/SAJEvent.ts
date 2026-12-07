/**
 * Base class for SAJ (Simple API for JSON) events.
 */
export class SAJEvent<T extends string> {
  name: T;
  /**
   * Creates a new `SAJEvent`.
   * @param name Event name discriminant.
   */
  constructor(name: T) {
    this.name = name;
  }
}
