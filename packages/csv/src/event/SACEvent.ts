/**
 * Base class for all SAC (Simple API for CSV) events.
 */
export class SACEvent<T extends string> {
  name: T;
  /**
   * Creates a new `SACEvent`.
   * @param name Event name discriminant.
   */
  constructor(name: T) {
    this.name = name;
  }
}
