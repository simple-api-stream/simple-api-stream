import {
  EndDocumentEvent as BaseEndDocumentEvent,
  SAEvent,
  StartDocumentEvent as BaseStartDocumentEvent,
} from "@simple-api-stream/core";
import type {
  EndArraySABEventInterface,
  EndCodeWithScopeSABEventInterface,
  EndDocumentSABEventInterface,
  EndMapSABEventInterface,
  KeySABEventInterface,
  SABEventInterface,
  StartArraySABEventInterface,
  StartCodeWithScopeSABEventInterface,
  StartDocumentSABEventInterface,
  StartMapSABEventInterface,
  ValueBinarySABEventInterface,
  ValueBooleanSABEventInterface,
  ValueDBPointerSABEventInterface,
  ValueDateTimeSABEventInterface,
  ValueDecimal128SABEventInterface,
  ValueDoubleSABEventInterface,
  ValueInt32SABEventInterface,
  ValueInt64SABEventInterface,
  ValueJavaScriptSABEventInterface,
  ValueMaxKeySABEventInterface,
  ValueMinKeySABEventInterface,
  ValueNullSABEventInterface,
  ValueObjectIdSABEventInterface,
  ValueRegExpSABEventInterface,
  ValueStringSABEventInterface,
  ValueSymbolSABEventInterface,
  ValueTimestampSABEventInterface,
  ValueUndefinedSABEventInterface,
} from "../event-interface/index.js";

export const BSON_DOCUMENT_KIND = "bson";

export class SABEvent<T extends SABEventInterface["name"]> extends SAEvent<T> {}

export class StartDocumentEvent
  extends BaseStartDocumentEvent<typeof BSON_DOCUMENT_KIND>
  implements StartDocumentSABEventInterface {
  constructor() {
    super(BSON_DOCUMENT_KIND);
  }
}

export class EndDocumentEvent extends BaseEndDocumentEvent implements EndDocumentSABEventInterface {}

export class StartMapEvent extends SABEvent<"startMap"> implements StartMapSABEventInterface {
  constructor() {
    super("startMap");
  }
}

export class EndMapEvent extends SABEvent<"endMap"> implements EndMapSABEventInterface {
  constructor() {
    super("endMap");
  }
}

export class StartArrayEvent extends SABEvent<"startArray"> implements StartArraySABEventInterface {
  constructor() {
    super("startArray");
  }
}

export class EndArrayEvent extends SABEvent<"endArray"> implements EndArraySABEventInterface {
  constructor() {
    super("endArray");
  }
}

export class KeyEvent extends SABEvent<"key"> implements KeySABEventInterface {
  value: string;
  constructor(value: string) {
    super("key");
    this.value = value;
  }
}

export class ValueDoubleEvent extends SABEvent<"valueDouble"> implements ValueDoubleSABEventInterface {
  value: number;
  constructor(value: number) {
    super("valueDouble");
    this.value = value;
  }
}

export class ValueStringEvent extends SABEvent<"valueString"> implements ValueStringSABEventInterface {
  value: string;
  constructor(value: string) {
    super("valueString");
    this.value = value;
  }
}

export class ValueBinaryEvent extends SABEvent<"valueBinary"> implements ValueBinarySABEventInterface {
  value: Uint8Array<ArrayBuffer>;
  subtype: number;
  constructor(value: Uint8Array, subtype = 0) {
    super("valueBinary");
    const copy = new Uint8Array(new ArrayBuffer(value.byteLength));
    copy.set(value);
    this.value = copy;
    this.subtype = subtype;
  }
}

export class ValueUndefinedEvent extends SABEvent<"valueUndefined"> implements ValueUndefinedSABEventInterface {
  constructor() {
    super("valueUndefined");
  }
}

export class ValueObjectIdEvent extends SABEvent<"valueObjectId"> implements ValueObjectIdSABEventInterface {
  value: Uint8Array<ArrayBuffer>;
  constructor(value: Uint8Array) {
    super("valueObjectId");
    const copy = new Uint8Array(new ArrayBuffer(value.byteLength));
    copy.set(value);
    this.value = copy;
  }
}

export class ValueBooleanEvent extends SABEvent<"valueBoolean"> implements ValueBooleanSABEventInterface {
  value: boolean;
  constructor(value: boolean) {
    super("valueBoolean");
    this.value = value;
  }
}

export class ValueDateTimeEvent extends SABEvent<"valueDateTime"> implements ValueDateTimeSABEventInterface {
  value: bigint;
  constructor(value: bigint) {
    super("valueDateTime");
    this.value = value;
  }
}

export class ValueNullEvent extends SABEvent<"valueNull"> implements ValueNullSABEventInterface {
  constructor() {
    super("valueNull");
  }
}

export class ValueRegExpEvent extends SABEvent<"valueRegExp"> implements ValueRegExpSABEventInterface {
  pattern: string;
  options: string;
  constructor(pattern: string, options: string) {
    super("valueRegExp");
    this.pattern = pattern;
    this.options = options;
  }
}

export class ValueDBPointerEvent extends SABEvent<"valueDBPointer"> implements ValueDBPointerSABEventInterface {
  namespace: string;
  oid: Uint8Array<ArrayBuffer>;
  constructor(namespace: string, oid: Uint8Array) {
    super("valueDBPointer");
    this.namespace = namespace;
    const copy = new Uint8Array(new ArrayBuffer(oid.byteLength));
    copy.set(oid);
    this.oid = copy;
  }
}

export class ValueJavaScriptEvent extends SABEvent<"valueJavaScript"> implements ValueJavaScriptSABEventInterface {
  code: string;
  constructor(code: string) {
    super("valueJavaScript");
    this.code = code;
  }
}

export class ValueSymbolEvent extends SABEvent<"valueSymbol"> implements ValueSymbolSABEventInterface {
  value: string;
  constructor(value: string) {
    super("valueSymbol");
    this.value = value;
  }
}

export class StartCodeWithScopeEvent extends SABEvent<"startCodeWithScope"> implements StartCodeWithScopeSABEventInterface {
  code: string;
  constructor(code: string) {
    super("startCodeWithScope");
    this.code = code;
  }
}

export class EndCodeWithScopeEvent extends SABEvent<"endCodeWithScope"> implements EndCodeWithScopeSABEventInterface {
  constructor() {
    super("endCodeWithScope");
  }
}

export class ValueInt32Event extends SABEvent<"valueInt32"> implements ValueInt32SABEventInterface {
  value: number;
  constructor(value: number) {
    super("valueInt32");
    this.value = value;
  }
}

export class ValueTimestampEvent extends SABEvent<"valueTimestamp"> implements ValueTimestampSABEventInterface {
  t: number;
  i: number;
  constructor(t: number, i: number) {
    super("valueTimestamp");
    this.t = t;
    this.i = i;
  }
}

export class ValueInt64Event extends SABEvent<"valueInt64"> implements ValueInt64SABEventInterface {
  value: bigint;
  constructor(value: bigint) {
    super("valueInt64");
    this.value = value;
  }
}

export class ValueDecimal128Event extends SABEvent<"valueDecimal128"> implements ValueDecimal128SABEventInterface {
  value: Uint8Array<ArrayBuffer>;
  constructor(value: Uint8Array) {
    super("valueDecimal128");
    const copy = new Uint8Array(new ArrayBuffer(value.byteLength));
    copy.set(value);
    this.value = copy;
  }
}

export class ValueMinKeyEvent extends SABEvent<"valueMinKey"> implements ValueMinKeySABEventInterface {
  constructor() {
    super("valueMinKey");
  }
}

export class ValueMaxKeyEvent extends SABEvent<"valueMaxKey"> implements ValueMaxKeySABEventInterface {
  constructor() {
    super("valueMaxKey");
  }
}
