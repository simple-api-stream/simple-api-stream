import { SAEvent } from "@simple-api-stream/core";

/**
 * Base event class for all SAMP (Simple API for MessagePack) events.
 */
export class SAMPEvent<T extends string> extends SAEvent<T> {
  constructor(name: T) {
    super(name);
  }
}
