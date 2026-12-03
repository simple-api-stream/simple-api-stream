import type { EndArraySABEventInterface } from "./EndArraySABEventInterface.js";
import type { EndCodeWithScopeSABEventInterface } from "./EndCodeWithScopeSABEventInterface.js";
import type { EndDocumentSABEventInterface } from "./EndDocumentSABEventInterface.js";
import type { EndMapSABEventInterface } from "./EndMapSABEventInterface.js";
import type { KeySABEventInterface } from "./KeySABEventInterface.js";
import type { StartArraySABEventInterface } from "./StartArraySABEventInterface.js";
import type { StartCodeWithScopeSABEventInterface } from "./StartCodeWithScopeSABEventInterface.js";
import type { StartDocumentSABEventInterface } from "./StartDocumentSABEventInterface.js";
import type { StartMapSABEventInterface } from "./StartMapSABEventInterface.js";
import type { ValueBinarySABEventInterface } from "./ValueBinarySABEventInterface.js";
import type { ValueBooleanSABEventInterface } from "./ValueBooleanSABEventInterface.js";
import type { ValueDBPointerSABEventInterface } from "./ValueDBPointerSABEventInterface.js";
import type { ValueDateTimeSABEventInterface } from "./ValueDateTimeSABEventInterface.js";
import type { ValueDecimal128SABEventInterface } from "./ValueDecimal128SABEventInterface.js";
import type { ValueDoubleSABEventInterface } from "./ValueDoubleSABEventInterface.js";
import type { ValueInt32SABEventInterface } from "./ValueInt32SABEventInterface.js";
import type { ValueInt64SABEventInterface } from "./ValueInt64SABEventInterface.js";
import type { ValueJavaScriptSABEventInterface } from "./ValueJavaScriptSABEventInterface.js";
import type { ValueMaxKeySABEventInterface } from "./ValueMaxKeySABEventInterface.js";
import type { ValueMinKeySABEventInterface } from "./ValueMinKeySABEventInterface.js";
import type { ValueNullSABEventInterface } from "./ValueNullSABEventInterface.js";
import type { ValueObjectIdSABEventInterface } from "./ValueObjectIdSABEventInterface.js";
import type { ValueRegExpSABEventInterface } from "./ValueRegExpSABEventInterface.js";
import type { ValueStringSABEventInterface } from "./ValueStringSABEventInterface.js";
import type { ValueSymbolSABEventInterface } from "./ValueSymbolSABEventInterface.js";
import type { ValueTimestampSABEventInterface } from "./ValueTimestampSABEventInterface.js";
import type { ValueUndefinedSABEventInterface } from "./ValueUndefinedSABEventInterface.js";

/**
 * Discriminated union of all SAB (Simple API for BSON) stream events.
 */
export type SABEventInterface =
  | StartDocumentSABEventInterface
  | EndDocumentSABEventInterface
  | StartMapSABEventInterface
  | EndMapSABEventInterface
  | StartArraySABEventInterface
  | EndArraySABEventInterface
  | KeySABEventInterface
  | ValueDoubleSABEventInterface
  | ValueStringSABEventInterface
  | ValueBinarySABEventInterface
  | ValueUndefinedSABEventInterface
  | ValueObjectIdSABEventInterface
  | ValueBooleanSABEventInterface
  | ValueDateTimeSABEventInterface
  | ValueNullSABEventInterface
  | ValueRegExpSABEventInterface
  | ValueDBPointerSABEventInterface
  | ValueJavaScriptSABEventInterface
  | ValueSymbolSABEventInterface
  | StartCodeWithScopeSABEventInterface
  | EndCodeWithScopeSABEventInterface
  | ValueInt32SABEventInterface
  | ValueTimestampSABEventInterface
  | ValueInt64SABEventInterface
  | ValueDecimal128SABEventInterface
  | ValueMinKeySABEventInterface
  | ValueMaxKeySABEventInterface;
