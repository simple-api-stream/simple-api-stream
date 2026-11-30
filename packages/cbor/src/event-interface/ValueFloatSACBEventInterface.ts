import type { SACB_VALUE_EVENT_TYPE } from "../event/ValueEvent.js";
import type { SACB_VALUE_FLOAT_TYPE } from "../event/ValueFloatEvent.js";

/**
 * IEEE 754 floating-point precision in bits for CBOR float items.
 */
export type FloatPrecision = 16 | 32 | 64;

/**
 * SACB event representing a CBOR floating-point number (Major Type 7, AI 25/26/27).
 */
export interface ValueFloatSACBEventInterface {
  name: typeof SACB_VALUE_EVENT_TYPE
  type: typeof SACB_VALUE_FLOAT_TYPE
  value: number
  precision?: FloatPrecision
}
