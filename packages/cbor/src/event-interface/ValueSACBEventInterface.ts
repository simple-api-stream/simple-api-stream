import type { ValueBooleanSACBEventInterface } from "./ValueBooleanSACBEventInterface.js";
import type { ValueBytesSACBEventInterface } from "./ValueBytesSACBEventInterface.js";
import type { ValueFloatSACBEventInterface } from "./ValueFloatSACBEventInterface.js";
import type { ValueIntegerSACBEventInterface } from "./ValueIntegerSACBEventInterface.js";
import type { ValueNullSACBEventInterface } from "./ValueNullSACBEventInterface.js";
import type { ValueSimpleSACBEventInterface } from "./ValueSimpleSACBEventInterface.js";
import type { ValueStringSACBEventInterface } from "./ValueStringSACBEventInterface.js";
import type { ValueUndefinedSACBEventInterface } from "./ValueUndefinedSACBEventInterface.js";

/**
 * Union of all primitive value SACB events.
 */
export type ValueSACBEventInterface =
  | ValueIntegerSACBEventInterface
  | ValueFloatSACBEventInterface
  | ValueStringSACBEventInterface
  | ValueBytesSACBEventInterface
  | ValueBooleanSACBEventInterface
  | ValueNullSACBEventInterface
  | ValueUndefinedSACBEventInterface
  | ValueSimpleSACBEventInterface;
