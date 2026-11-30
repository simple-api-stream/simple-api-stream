import {
  EndDocumentEvent as CoreEndDocumentEvent,
  ErrorEvent as CoreErrorEvent,
  SAEvent,
  StartDocumentEvent as CoreStartDocumentEvent,
} from "@simple-api-stream/core";
import type {
  EndArraySAMPEventInterface,
  EndDocumentSAMPEventInterface,
  EndMapSAMPEventInterface,
  ErrorSAMPEventInterface,
  FloatPrecision,
  StartArraySAMPEventInterface,
  StartDocumentSAMPEventInterface,
  StartMapSAMPEventInterface,
  ValueBooleanSAMPEventInterface,
  ValueBytesSAMPEventInterface,
  ValueExtSAMPEventInterface,
  ValueFloatSAMPEventInterface,
  ValueIntegerSAMPEventInterface,
  ValueNullSAMPEventInterface,
  ValueStringSAMPEventInterface,
} from "../event-interface/index.js";

/**
 * Document kind identifier for SAMP (`"msgpack"`) start-document events.
 */
export const SAMP_START_DOCUMENT_EVENT_KIND = "msgpack";

/**
 * Concrete SAMP event marking the start of a MessagePack document.
 */
export class StartDocumentEvent extends CoreStartDocumentEvent<typeof SAMP_START_DOCUMENT_EVENT_KIND> implements StartDocumentSAMPEventInterface {
  constructor() {
    super(SAMP_START_DOCUMENT_EVENT_KIND);
  }
}

/**
 * Concrete SAMP event marking the end of a MessagePack document.
 */
export class EndDocumentEvent extends CoreEndDocumentEvent implements EndDocumentSAMPEventInterface {
  constructor() {
    super();
  }
}

/**
 * Concrete SAMP event representing an inline parse error.
 */
export class ErrorEvent extends CoreErrorEvent implements ErrorSAMPEventInterface {
  constructor(error: unknown) {
    super(error);
  }
}

/**
 * Concrete SAMP event marking the start of a MessagePack array.
 */
export class StartArrayEvent extends SAEvent<"startArray"> implements StartArraySAMPEventInterface {
  length?: number;

  constructor(length?: number) {
    super("startArray");
    if (length !== undefined) this.length = length;
  }
}

/**
 * Concrete SAMP event marking the end of a MessagePack array.
 */
export class EndArrayEvent extends SAEvent<"endArray"> implements EndArraySAMPEventInterface {
  constructor() {
    super("endArray");
  }
}

/**
 * Concrete SAMP event marking the start of a MessagePack map.
 */
export class StartMapEvent extends SAEvent<"startMap"> implements StartMapSAMPEventInterface {
  length?: number;

  constructor(length?: number) {
    super("startMap");
    if (length !== undefined) this.length = length;
  }
}

/**
 * Concrete SAMP event marking the end of a MessagePack map.
 */
export class EndMapEvent extends SAEvent<"endMap"> implements EndMapSAMPEventInterface {
  constructor() {
    super("endMap");
  }
}

/**
 * Concrete SAMP event representing a MessagePack integer value.
 */
export class ValueIntegerEvent extends SAEvent<"value"> implements ValueIntegerSAMPEventInterface {
  readonly type = "integer" as const;
  value: number | bigint;

  constructor(value: number | bigint) {
    super("value");
    this.value = value;
  }
}

/**
 * Concrete SAMP event representing a MessagePack floating-point value.
 */
export class ValueFloatEvent extends SAEvent<"value"> implements ValueFloatSAMPEventInterface {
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
 * Concrete SAMP event representing a MessagePack UTF-8 string value.
 */
export class ValueStringEvent extends SAEvent<"value"> implements ValueStringSAMPEventInterface {
  readonly type = "string" as const;
  value: string;

  constructor(value: string) {
    super("value");
    this.value = value;
  }
}

/**
 * Concrete SAMP event representing a MessagePack binary value.
 */
export class ValueBytesEvent extends SAEvent<"value"> implements ValueBytesSAMPEventInterface {
  readonly type = "bytes" as const;
  value: Uint8Array;

  constructor(value: Uint8Array) {
    super("value");
    this.value = value;
  }
}

/**
 * Concrete SAMP event representing a MessagePack boolean value.
 */
export class ValueBooleanEvent extends SAEvent<"value"> implements ValueBooleanSAMPEventInterface {
  readonly type = "boolean" as const;
  value: boolean;

  constructor(value: boolean) {
    super("value");
    this.value = value;
  }
}

/**
 * Concrete SAMP event representing MessagePack `nil` (`null`).
 */
export class ValueNullEvent extends SAEvent<"value"> implements ValueNullSAMPEventInterface {
  readonly type = "null" as const;
  readonly value = null;

  constructor() {
    super("value");
  }
}

/**
 * Concrete SAMP event representing a MessagePack extension (`ext`) value.
 */
export class ValueExtEvent extends SAEvent<"value"> implements ValueExtSAMPEventInterface {
  readonly type = "ext" as const;
  extType: number;
  value: Uint8Array;

  constructor(extType: number, value: Uint8Array) {
    super("value");
    this.extType = extType;
    this.value = value;
  }
}
