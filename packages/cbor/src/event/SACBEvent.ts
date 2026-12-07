/**
 * Base event class for all SACB (Simple API for CBOR) events.
 */
export class SACBEvent<T extends string> {
  name: T;
  /**
   * @param name Event name discriminant.
   */
  constructor(name: T) {
    this.name = name;
  }
}
