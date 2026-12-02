import type {
  EndArraySABEventInterface,
  EndCodeWithScopeSABEventInterface,
  EndDocumentSABEventInterface,
  EndMapSABEventInterface,
  KeySABEventInterface,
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

/**
 * Callback interface for consuming SAB (Simple API for BSON) events.
 */
export interface SABHandler {
  onStartDocument?: (event: StartDocumentSABEventInterface) => void
  onEndDocument?: (event: EndDocumentSABEventInterface) => void
  onStartMap?: (event: StartMapSABEventInterface) => void
  onEndMap?: (event: EndMapSABEventInterface) => void
  onStartArray?: (event: StartArraySABEventInterface) => void
  onEndArray?: (event: EndArraySABEventInterface) => void
  onKey?: (event: KeySABEventInterface) => void
  onValueDouble?: (event: ValueDoubleSABEventInterface) => void
  onValueString?: (event: ValueStringSABEventInterface) => void
  onValueBinary?: (event: ValueBinarySABEventInterface) => void
  onValueUndefined?: (event: ValueUndefinedSABEventInterface) => void
  onValueObjectId?: (event: ValueObjectIdSABEventInterface) => void
  onValueBoolean?: (event: ValueBooleanSABEventInterface) => void
  onValueDateTime?: (event: ValueDateTimeSABEventInterface) => void
  onValueNull?: (event: ValueNullSABEventInterface) => void
  onValueRegExp?: (event: ValueRegExpSABEventInterface) => void
  onValueDBPointer?: (event: ValueDBPointerSABEventInterface) => void
  onValueJavaScript?: (event: ValueJavaScriptSABEventInterface) => void
  onValueSymbol?: (event: ValueSymbolSABEventInterface) => void
  onStartCodeWithScope?: (event: StartCodeWithScopeSABEventInterface) => void
  onEndCodeWithScope?: (event: EndCodeWithScopeSABEventInterface) => void
  onValueInt32?: (event: ValueInt32SABEventInterface) => void
  onValueTimestamp?: (event: ValueTimestampSABEventInterface) => void
  onValueInt64?: (event: ValueInt64SABEventInterface) => void
  onValueDecimal128?: (event: ValueDecimal128SABEventInterface) => void
  onValueMinKey?: (event: ValueMinKeySABEventInterface) => void
  onValueMaxKey?: (event: ValueMaxKeySABEventInterface) => void
}

/**
 * Imperative event resolver interface for programmatically emitting SAB events.
 */
export interface SABResolver {
  startDocument(): void
  endDocument(): void
  startMap(): void
  endMap(): void
  startArray(): void
  endArray(): void
  key(value: string): void
  valueDouble(value: number): void
  valueString(value: string): void
  valueBinary(value: Uint8Array, subtype?: number): void
  valueUndefined(): void
  valueObjectId(value: Uint8Array): void
  valueBoolean(value: boolean): void
  valueDateTime(value: bigint): void
  valueNull(): void
  valueRegExp(pattern: string, options?: string): void
  valueDBPointer(namespace: string, oid: Uint8Array): void
  valueJavaScript(code: string): void
  valueSymbol(value: string): void
  startCodeWithScope(code: string): void
  endCodeWithScope(): void
  valueInt32(value: number): void
  valueTimestamp(t: number, i: number): void
  valueInt64(value: bigint): void
  valueDecimal128(value: Uint8Array): void
  valueMinKey(): void
  valueMaxKey(): void
  close(): void
}
