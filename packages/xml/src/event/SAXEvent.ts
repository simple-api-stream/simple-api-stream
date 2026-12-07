/**
 * Base class for SAX (Simple API for XML) events.
 */
export class SAXEvent<T extends string> {
  name: T;
  /**
   * Creates a new `SAXEvent`.
   * @param name Event name discriminant.
   */
  constructor(name: T) {
    this.name = name;
  }
}
