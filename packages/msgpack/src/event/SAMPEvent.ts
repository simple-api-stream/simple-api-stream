import { SAEvent } from "@simple-api-stream/core";

/**
 * Base event class for all SAMP (Simple API for MessagePack) events.
 */
export class SAMPEvent<T extends string> extends SAEvent<T> {
  /**
   * @param name Event name discriminant.
   */
  constructor(name: T) {
    super(name);
  }
}
