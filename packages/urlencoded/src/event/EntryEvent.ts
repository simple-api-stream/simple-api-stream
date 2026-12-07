import type { EntrySAUEventInterface } from "../event-interface/index.js";
import { SAUEvent } from "./SAUEvent.js";

/**
 * Event name constant for URL-encoded entry events.
 */
export const SAU_ENTRY_EVENT_TYPE = "entry";

/**
 * Concrete SAU event representing a decoded `key=value` (or bare `key`) entry.
 */
export class EntryEvent extends SAUEvent<typeof SAU_ENTRY_EVENT_TYPE> implements EntrySAUEventInterface {
  key: string;
  value: string;
  hasValue: boolean;

  /**
   * Creates a new `EntryEvent`.
   *
   * @param key Decoded entry key.
   * @param value Decoded entry value.
   * @param hasValue Whether an explicit `=` delimiter was present (default: `true`).
   */
  constructor(key: string, value: string, hasValue = true) {
    super(SAU_ENTRY_EVENT_TYPE);
    this.key = key;
    this.value = value;
    this.hasValue = hasValue;
  }
}
