import type { SAMP_VALUE_EVENT_TYPE } from "../event/ValueEvent.js";
import type { SAMP_VALUE_FLOAT_TYPE } from "../event/ValueFloatEvent.js";

/**
 * IEEE 754 floating-point precision in bits for MessagePack float items.
 */
export type FloatPrecision = 32 | 64;

/**
 * SAMP event representing a MessagePack floating-point value (float32 or float64).
 */
export interface ValueFloatSAMPEventInterface {
  name: typeof SAMP_VALUE_EVENT_TYPE
  type: typeof SAMP_VALUE_FLOAT_TYPE
  value: number
  precision?: FloatPrecision
}
