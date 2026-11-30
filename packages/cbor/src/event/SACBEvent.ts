import { SAEvent } from "@simple-api-stream/core";

/**
 * Base event class for all SACB (Simple API for CBOR) events.
 */
export class SACBEvent<T extends string> extends SAEvent<T> {
  constructor(name: T) {
    super(name);
  }
}
