import {
  EndDocumentEvent as CoreEndDocumentEvent,
  ErrorEvent as CoreErrorEvent,
  SAEvent,
  StartDocumentEvent as CoreStartDocumentEvent,
} from "@simple-api-stream/core";
import type {
  EndArraySACBEventInterface,
  EndDocumentSACBEventInterface,
  EndMapSACBEventInterface,
  ErrorSACBEventInterface,
  FloatPrecision,
  StartArraySACBEventInterface,
  StartDocumentSACBEventInterface,
  StartMapSACBEventInterface,
  TagSACBEventInterface,
  ValueBooleanSACBEventInterface,
  ValueBytesSACBEventInterface,
  ValueFloatSACBEventInterface,
  ValueIntegerSACBEventInterface,
  ValueNullSACBEventInterface,
  ValueSimpleSACBEventInterface,
  ValueStringSACBEventInterface,
  ValueUndefinedSACBEventInterface,
} from "../event-interface/index.js";

/**
 * Document kind identifier for SACB (`"cbor"`) start-document events.
 */
export const SACB_START_DOCUMENT_EVENT_KIND = "cbor";

/**
 * Concrete SACB event marking the start of a CBOR document.
 */
export class StartDocumentEvent extends CoreStartDocumentEvent<typeof SACB_START_DOCUMENT_EVENT_KIND> implements StartDocumentSACBEventInterface {
  constructor() {
    super(SACB_START_DOCUMENT_EVENT_KIND);
  }
}

/**
 * Concrete SACB event marking the end of a CBOR document.
 */
export class EndDocumentEvent extends CoreEndDocumentEvent implements EndDocumentSACBEventInterface {
  constructor() {
    super();
  }
}

/**
 * Concrete SACB event representing an inline parse error.
 */
export class ErrorEvent extends CoreErrorEvent implements ErrorSACBEventInterface {
  constructor(error: unknown) {
    super(error);
  }
}

/**
 * Concrete SACB event marking the start of a CBOR array.
 */
export class StartArrayEvent extends SAEvent<"startArray"> implements StartArraySACBEventInterface {
  length?: number;
  indefinite?: boolean;

  constructor(length?: number, indefinite?: boolean) {
    super("startArray");
    if (length !== undefined) this.length = length;
    if (indefinite !== undefined) this.indefinite = indefinite;
  }
}

/**
 * Concrete SACB event marking the end of a CBOR array.
 */
export class EndArrayEvent extends SAEvent<"endArray"> implements EndArraySACBEventInterface {
  constructor() {
    super("endArray");
  }
}

/**
 * Concrete SACB event marking the start of a CBOR map.
 */
export class StartMapEvent extends SAEvent<"startMap"> implements StartMapSACBEventInterface {
  length?: number;
  indefinite?: boolean;

  constructor(length?: number, indefinite?: boolean) {
    super("startMap");
    if (length !== undefined) this.length = length;
    if (indefinite !== undefined) this.indefinite = indefinite;
  }
}

/**
 * Concrete SACB event marking the end of a CBOR map.
 */
export class EndMapEvent extends SAEvent<"endMap"> implements EndMapSACBEventInterface {
  constructor() {
    super("endMap");
  }
}

/**
 * Concrete SACB event representing a CBOR semantic tag.
 */
export class TagEvent extends SAEvent<"tag"> implements TagSACBEventInterface {
  tag: number | bigint;

  constructor(tag: number | bigint) {
    super("tag");
    this.tag = tag;
  }
}

/**
 * Concrete SACB event representing a CBOR integer value.
 */
export class ValueIntegerEvent extends SAEvent<"value"> implements ValueIntegerSACBEventInterface {
  readonly type = "integer" as const;
  value: number | bigint;

  constructor(value: number | bigint) {
    super("value");
    this.value = value;
  }
}

/**
 * Concrete SACB event representing a CBOR floating-point value.
 */
export class ValueFloatEvent extends SAEvent<"value"> implements ValueFloatSACBEventInterface {
  readonly type = "float" as const;
  value: number;
  precision?: FloatPrecision;

  constructor(value: number, precision?: FloatPrecision) {
    super("value");
    this.value = value;
    if (precision !== undefined) this.precision = precision;
  }
}

/**
 * Concrete SACB event representing a CBOR UTF-8 text string value.
 */
export class ValueStringEvent extends SAEvent<"value"> implements ValueStringSACBEventInterface {
  readonly type = "string" as const;
  value: string;

  constructor(value: string) {
    super("value");
    this.value = value;
  }
}

/**
 * Concrete SACB event representing a CBOR byte string value.
 */
export class ValueBytesEvent extends SAEvent<"value"> implements ValueBytesSACBEventInterface {
  readonly type = "bytes" as const;
  value: Uint8Array;

  constructor(value: Uint8Array) {
    super("value");
    this.value = value;
  }
}

/**
 * Concrete SACB event representing a CBOR boolean value.
 */
export class ValueBooleanEvent extends SAEvent<"value"> implements ValueBooleanSACBEventInterface {
  readonly type = "boolean" as const;
  value: boolean;

  constructor(value: boolean) {
    super("value");
    this.value = value;
  }
}

/**
 * Concrete SACB event representing CBOR `null`.
 */
export class ValueNullEvent extends SAEvent<"value"> implements ValueNullSACBEventInterface {
  readonly type = "null" as const;
  readonly value = null;

  constructor() {
    super("value");
  }
}

/**
 * Concrete SACB event representing CBOR `undefined`.
 */
export class ValueUndefinedEvent extends SAEvent<"value"> implements ValueUndefinedSACBEventInterface {
  readonly type = "undefined" as const;
  readonly value = undefined;

  constructor() {
    super("value");
  }
}

/**
 * Concrete SACB event representing an unassigned CBOR simple value.
 */
export class ValueSimpleEvent extends SAEvent<"value"> implements ValueSimpleSACBEventInterface {
  readonly type = "simple" as const;
  value: number;

  constructor(value: number) {
    super("value");
    this.value = value;
  }
}
