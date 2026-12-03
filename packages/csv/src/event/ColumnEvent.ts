import type { ColumnSACEventInterface } from "../event-interface/index.js";
import { SACEvent } from "./SACEvent.js";

/**
 * Event name constant for CSV column (cell) events.
 */
export const SAC_COLUMN_EVENT_TYPE = "column";

/**
 * Optional metadata attached to a CSV column event.
 */
export interface ColumnEventOptions {
  /** Zero-based column index within the row. */
  index?: number
  /** Corresponding header name for this column, if available. */
  header?: string
  /** Whether the column value was enclosed in quotes in the source CSV. */
  quoted?: boolean
}

/**
 * Event class representing a CSV column (cell).
 */
export class ColumnEvent extends SACEvent<typeof SAC_COLUMN_EVENT_TYPE> implements ColumnSACEventInterface {
  value: string;
  declare index?: number;
  declare header?: string;
  declare quoted?: boolean;
  /**
   * Creates a new `ColumnEvent`.
   * @param value Column string value.
   * @param options Optional column metadata such as index, header, and quoted flag.
   */
  constructor(value: string, options?: ColumnEventOptions) {
    super(SAC_COLUMN_EVENT_TYPE);
    this.value = value;
    if (options?.index !== undefined) this.index = options.index;
    if (options?.header !== undefined) this.header = options.header;
    if (options?.quoted !== undefined) this.quoted = options.quoted;
  }
}
