/**
 * Base event class for all SAMP (Simple API for MessagePack) events.
 */
export class SAMPEvent<T extends string> {
  name: T;
  /**
   * @param name Event name discriminant.
   */
  constructor(name: T) {
    this.name = name;
  }
}
