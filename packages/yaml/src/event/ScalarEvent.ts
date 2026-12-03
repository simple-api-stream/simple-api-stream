import type {
  ScalarSAYEventInterface,
  ScalarStyle,
  ScalarValueType,
  ScalarValueTypeMap,
} from "../event-interface/index.js";
import { SAYEvent } from "./SAYEvent.js";

/**
 * Event name constant for YAML scalar events (`"scalar"`).
 */
export const SAY_SCALAR_EVENT_TYPE = "scalar";

/**
 * Optional metadata for constructing a `ScalarEvent` (style, anchor, and tag).
 */
export type ScalarEventOptions = {
  /** Scalar presentation style (e.g., plain, quoted, literal, or folded). */
  style?: ScalarStyle
  /** Optional YAML anchor name attached to the scalar (without the leading `&`). */
  anchor?: string
  /** Optional YAML tag attached to the scalar (e.g., `!!str`). */
  tag?: string
};

/**
 * Event class representing a YAML scalar value.
 */
export class ScalarEvent<VT extends ScalarValueType = ScalarValueType> extends SAYEvent<typeof SAY_SCALAR_EVENT_TYPE> {
  type: VT;
  value: ScalarValueTypeMap[VT];
  declare style?: ScalarStyle;
  declare anchor?: string;
  declare tag?: string;

  /**
   * Creates a new `ScalarEvent`.
   * @param type The scalar value type discriminator.
   * @param value The scalar value matching `type`.
   * @param options Optional scalar metadata such as style, anchor, and tag.
   */
  constructor(type: VT, value: ScalarValueTypeMap[VT], options?: ScalarEventOptions) {
    super(SAY_SCALAR_EVENT_TYPE);
    this.type = type;
    this.value = value;
    if (options?.style !== undefined) this.style = options.style;
    if (options?.anchor !== undefined) this.anchor = options.anchor;
    if (options?.tag !== undefined) this.tag = options.tag;
  }

  /**
   * Narrows this event instance to the `ScalarSAYEventInterface` discriminated union.
   */
  toInterface(): ScalarSAYEventInterface {
    return this as unknown as ScalarSAYEventInterface;
  }
}
