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
  /**
   * Emits a document key event.
   *
   * @param value Element key string.
   */
  key(value: string): void
  /**
   * Emits a 64-bit IEEE 754 floating-point value event.
   *
   * @param value Double-precision number value.
   */
  valueDouble(value: number): void
  /**
   * Emits a UTF-8 string value event.
   *
   * @param value String value.
   */
  valueString(value: string): void
  /**
   * Emits a BSON Binary value event.
   *
   * @param value Binary payload bytes.
   * @param subtype Optional BSON binary subtype byte (default: `0`).
   */
  valueBinary(value: Uint8Array, subtype?: number): void
  valueUndefined(): void
  /**
   * Emits a 12-byte BSON ObjectId value event.
   *
   * @param value 12-byte ObjectId buffer.
   */
  valueObjectId(value: Uint8Array): void
  /**
   * Emits a boolean value event.
   *
   * @param value Boolean value.
   */
  valueBoolean(value: boolean): void
  /**
   * Emits a BSON UTC DateTime value event.
   *
   * @param value Milliseconds since the Unix epoch as a signed 64-bit integer.
   */
  valueDateTime(value: bigint): void
  valueNull(): void
  /**
   * Emits a BSON RegExp value event.
   *
   * @param pattern Regular expression pattern string.
   * @param options Optional regular expression flags string.
   */
  valueRegExp(pattern: string, options?: string): void
  /**
   * Emits a deprecated BSON DBPointer value event.
   *
   * @param namespace Target namespace string.
   * @param oid 12-byte ObjectId buffer.
   */
  valueDBPointer(namespace: string, oid: Uint8Array): void
  /**
   * Emits a BSON JavaScript code value event.
   *
   * @param code JavaScript source string.
   */
  valueJavaScript(code: string): void
  /**
   * Emits a deprecated BSON Symbol value event.
   *
   * @param value Symbol string value.
   */
  valueSymbol(value: string): void
  /**
   * Emits the start of a BSON JavaScript Code with Scope event.
   *
   * @param code JavaScript source string.
   */
  startCodeWithScope(code: string): void
  endCodeWithScope(): void
  /**
   * Emits a 32-bit signed integer value event.
   *
   * @param value 32-bit signed integer value.
   */
  valueInt32(value: number): void
  /**
   * Emits a BSON internal Timestamp value event.
   *
   * @param t Unsigned 32-bit Unix timestamp in seconds.
   * @param i Unsigned 32-bit incrementing ordinal.
   */
  valueTimestamp(t: number, i: number): void
  /**
   * Emits a 64-bit signed integer value event.
   *
   * @param value 64-bit signed integer value.
   */
  valueInt64(value: bigint): void
  /**
   * Emits a 16-byte BSON Decimal128 value event.
   *
   * @param value 16-byte little-endian IEEE 754-2008 Decimal128 buffer.
   */
  valueDecimal128(value: Uint8Array): void
  valueMinKey(): void
  valueMaxKey(): void
  close(): void
}
