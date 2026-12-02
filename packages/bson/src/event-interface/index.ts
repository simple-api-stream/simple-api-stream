import type {
  EndDocumentSAEventInterface,
  StartDocumentSAEventInterface,
} from "@simple-api-stream/core";

export type StartDocumentSABEventInterface = StartDocumentSAEventInterface<"bson">;
export type EndDocumentSABEventInterface = EndDocumentSAEventInterface;

export interface StartMapSABEventInterface {
  name: "startMap"
}
export interface EndMapSABEventInterface {
  name: "endMap"
}

export interface StartArraySABEventInterface {
  name: "startArray"
}
export interface EndArraySABEventInterface {
  name: "endArray"
}

export interface KeySABEventInterface {
  name: "key"
  value: string
}

export interface ValueDoubleSABEventInterface {
  name: "valueDouble"
  value: number
}

export interface ValueStringSABEventInterface {
  name: "valueString"
  value: string
}

export interface ValueBinarySABEventInterface {
  name: "valueBinary"
  value: Uint8Array<ArrayBuffer>
  subtype: number
}

export interface ValueUndefinedSABEventInterface {
  name: "valueUndefined"
}

export interface ValueObjectIdSABEventInterface {
  name: "valueObjectId"
  value: Uint8Array<ArrayBuffer>
}

export interface ValueBooleanSABEventInterface {
  name: "valueBoolean"
  value: boolean
}

export interface ValueDateTimeSABEventInterface {
  name: "valueDateTime"
  value: bigint
}

export interface ValueNullSABEventInterface {
  name: "valueNull"
}

export interface ValueRegExpSABEventInterface {
  name: "valueRegExp"
  pattern: string
  options: string
}

export interface ValueDBPointerSABEventInterface {
  name: "valueDBPointer"
  namespace: string
  oid: Uint8Array<ArrayBuffer>
}

export interface ValueJavaScriptSABEventInterface {
  name: "valueJavaScript"
  code: string
}

export interface ValueSymbolSABEventInterface {
  name: "valueSymbol"
  value: string
}

export interface StartCodeWithScopeSABEventInterface {
  name: "startCodeWithScope"
  code: string
}

export interface EndCodeWithScopeSABEventInterface {
  name: "endCodeWithScope"
}

export interface ValueInt32SABEventInterface {
  name: "valueInt32"
  value: number
}

export interface ValueTimestampSABEventInterface {
  name: "valueTimestamp"
  t: number
  i: number
}

export interface ValueInt64SABEventInterface {
  name: "valueInt64"
  value: bigint
}

export interface ValueDecimal128SABEventInterface {
  name: "valueDecimal128"
  value: Uint8Array<ArrayBuffer>
}

export interface ValueMinKeySABEventInterface {
  name: "valueMinKey"
}

export interface ValueMaxKeySABEventInterface {
  name: "valueMaxKey"
}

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
