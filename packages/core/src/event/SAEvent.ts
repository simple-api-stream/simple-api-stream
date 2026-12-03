/**
 * Simple API Event Base class
 */
export class SAEvent<T extends string> {
  name: T;
  /**
   * Creates a new `SAEvent`.
   * @param name The event name identifier.
   */
  constructor(name: T) {
    this.name = name;
  }
}
