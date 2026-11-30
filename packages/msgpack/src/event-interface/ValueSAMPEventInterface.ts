import type { ValueBooleanSAMPEventInterface } from "./ValueBooleanSAMPEventInterface.js";
import type { ValueBytesSAMPEventInterface } from "./ValueBytesSAMPEventInterface.js";
import type { ValueExtSAMPEventInterface } from "./ValueExtSAMPEventInterface.js";
import type { ValueFloatSAMPEventInterface } from "./ValueFloatSAMPEventInterface.js";
import type { ValueIntegerSAMPEventInterface } from "./ValueIntegerSAMPEventInterface.js";
import type { ValueNullSAMPEventInterface } from "./ValueNullSAMPEventInterface.js";
import type { ValueStringSAMPEventInterface } from "./ValueStringSAMPEventInterface.js";

/**
 * Union of all primitive value SAMP events.
 */
export type ValueSAMPEventInterface =
  | ValueIntegerSAMPEventInterface
  | ValueFloatSAMPEventInterface
  | ValueStringSAMPEventInterface
  | ValueBytesSAMPEventInterface
  | ValueBooleanSAMPEventInterface
  | ValueNullSAMPEventInterface
  | ValueExtSAMPEventInterface;
