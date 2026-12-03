/**
 * Protocol Buffers wire type constants (RFC / Protobuf binary wire format).
 */
export const PROTOBUF_WIRE_TYPE = {
  /** int32, int64, uint32, uint64, sint32, sint64, bool, enum */
  VARINT: 0,
  /** fixed64, sfixed64, double */
  I64: 1,
  /** string, bytes, embedded messages, packed repeated fields */
  LEN: 2,
  /** Start group (deprecated proto2) */
  SGROUP: 3,
  /** End group (deprecated proto2) */
  EGROUP: 4,
  /** fixed32, sfixed32, float */
  I32: 5,
} as const;

/**
 * Union of valid Protocol Buffers wire type numeric values (`0` through `5`).
 */
export type ProtobufWireType = (typeof PROTOBUF_WIRE_TYPE)[keyof typeof PROTOBUF_WIRE_TYPE];

const UINT64_MASK = 0xffffffffffffffffn;
const MAX_FIELD_NUMBER = 536870911; // 2^29 - 1

/**
 * Validates that a Protobuf field number is an integer within the legal range (`1` to `2^29 - 1`).
 *
 * @param fieldNumber Field number to validate.
 */
export function assertValidFieldNumber(fieldNumber: number): void {
  if (!Number.isInteger(fieldNumber) || fieldNumber < 1 || fieldNumber > MAX_FIELD_NUMBER) {
    throw new Error(`Invalid Protobuf field number: ${fieldNumber} (must be 1..${MAX_FIELD_NUMBER})`);
  }
}

/**
 * Encodes an unsigned 64-bit integer (or non-negative number) as a Protobuf base-128 varint.
 *
 * @param value Integer value to encode.
 */
export function encodeVarint(value: bigint | number): Uint8Array<ArrayBuffer> {
  let v = typeof value === "bigint" ? value : BigInt(value);
  if (v < 0n) {
    // Two's complement 64-bit encoding (standard for negative int32/int64 in Protobuf)
    v = BigInt.asUintN(64, v);
  }
  else if (v > UINT64_MASK) {
    throw new Error(`Protobuf varint value out of 64-bit range: ${v}`);
  }

  const out: number[] = [];
  while (v > 0x7fn) {
    out.push(Number((v & 0x7fn) | 0x80n));
    v >>= 7n;
  }
  out.push(Number(v));
  const buf = new Uint8Array(new ArrayBuffer(out.length));
  buf.set(out);
  return buf;
}

/**
 * Encodes a signed 32-bit integer using Protobuf ZigZag encoding (`sint32`).
 *
 * @param n Signed 32-bit integer to encode.
 */
export function encodeZigZag32(n: number): number {
  return ((n << 1) ^ (n >> 31)) >>> 0;
}

/**
 * Decodes a Protobuf ZigZag-encoded unsigned 32-bit integer (`sint32`).
 *
 * @param n ZigZag-encoded unsigned 32-bit integer.
 */
export function decodeZigZag32(n: number | bigint): number {
  const u = typeof n === "bigint" ? Number(n & 0xffffffffn) : (n >>> 0);
  return (u >>> 1) ^ -(u & 1);
}

/**
 * Encodes a signed 64-bit integer using Protobuf ZigZag encoding (`sint64`).
 *
 * @param n Signed 64-bit integer to encode.
 */
export function encodeZigZag64(n: bigint): bigint {
  return BigInt.asUintN(64, (n << 1n) ^ (n >> 63n));
}

/**
 * Decodes a Protobuf ZigZag-encoded unsigned 64-bit integer (`sint64`).
 *
 * @param n ZigZag-encoded unsigned 64-bit integer.
 */
export function decodeZigZag64(n: bigint): bigint {
  return BigInt.asIntN(64, (n >> 1n) ^ -(n & 1n));
}

/**
 * Interprets a raw varint `bigint` as a signed 32-bit integer (`int32`).
 *
 * @param v Raw unsigned 64-bit varint value.
 */
export function varintToInt32(v: bigint): number {
  return Number(BigInt.asIntN(32, v));
}

/**
 * Interprets a raw varint `bigint` as a signed 64-bit integer (`int64`).
 *
 * @param v Raw unsigned 64-bit varint value.
 */
export function varintToInt64(v: bigint): bigint {
  return BigInt.asIntN(64, v);
}

/**
 * Interprets 4 fixed32 bytes (little-endian) as an unsigned 32-bit integer (`fixed32`).
 *
 * @param bytes 4-byte little-endian buffer.
 */
export function fixed32ToUint32(bytes: Uint8Array): number {
  if (bytes.byteLength !== 4) throw new Error(`Expected 4 bytes for fixed32, got ${bytes.byteLength}`);
  return new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0, true);
}

/**
 * Interprets 4 fixed32 bytes (little-endian) as a signed 32-bit integer (`sfixed32`).
 *
 * @param bytes 4-byte little-endian buffer.
 */
export function fixed32ToInt32(bytes: Uint8Array): number {
  if (bytes.byteLength !== 4) throw new Error(`Expected 4 bytes for fixed32, got ${bytes.byteLength}`);
  return new DataView(bytes.buffer, bytes.byteOffset, 4).getInt32(0, true);
}

/**
 * Interprets 4 fixed32 bytes (little-endian) as an IEEE 754 float32 (`float`).
 *
 * @param bytes 4-byte little-endian buffer.
 */
export function fixed32ToFloat(bytes: Uint8Array): number {
  if (bytes.byteLength !== 4) throw new Error(`Expected 4 bytes for fixed32, got ${bytes.byteLength}`);
  return new DataView(bytes.buffer, bytes.byteOffset, 4).getFloat32(0, true);
}

/**
 * Encodes a uint32 as 4 little-endian bytes (`fixed32`).
 *
 * @param value Unsigned 32-bit integer value.
 */
export function uint32ToFixed32(value: number): Uint8Array<ArrayBuffer> {
  const buf = new Uint8Array(new ArrayBuffer(4));
  new DataView(buf.buffer).setUint32(0, value, true);
  return buf;
}

/**
 * Encodes an int32 as 4 little-endian bytes (`sfixed32`).
 *
 * @param value Signed 32-bit integer value.
 */
export function int32ToFixed32(value: number): Uint8Array<ArrayBuffer> {
  const buf = new Uint8Array(new ArrayBuffer(4));
  new DataView(buf.buffer).setInt32(0, value, true);
  return buf;
}

/**
 * Encodes a float32 as 4 little-endian bytes (`float`).
 *
 * @param value 32-bit floating-point value.
 */
export function floatToFixed32(value: number): Uint8Array<ArrayBuffer> {
  const buf = new Uint8Array(new ArrayBuffer(4));
  new DataView(buf.buffer).setFloat32(0, value, true);
  return buf;
}

/**
 * Interprets 8 fixed64 bytes (little-endian) as an unsigned 64-bit integer (`fixed64`).
 *
 * @param bytes 8-byte little-endian buffer.
 */
export function fixed64ToBigUint64(bytes: Uint8Array): bigint {
  if (bytes.byteLength !== 8) throw new Error(`Expected 8 bytes for fixed64, got ${bytes.byteLength}`);
  return new DataView(bytes.buffer, bytes.byteOffset, 8).getBigUint64(0, true);
}

/**
 * Interprets 8 fixed64 bytes (little-endian) as a signed 64-bit integer (`sfixed64`).
 *
 * @param bytes 8-byte little-endian buffer.
 */
export function fixed64ToBigInt64(bytes: Uint8Array): bigint {
  if (bytes.byteLength !== 8) throw new Error(`Expected 8 bytes for fixed64, got ${bytes.byteLength}`);
  return new DataView(bytes.buffer, bytes.byteOffset, 8).getBigInt64(0, true);
}

/**
 * Interprets 8 fixed64 bytes (little-endian) as an IEEE 754 float64 (`double`).
 *
 * @param bytes 8-byte little-endian buffer.
 */
export function fixed64ToDouble(bytes: Uint8Array): number {
  if (bytes.byteLength !== 8) throw new Error(`Expected 8 bytes for fixed64, got ${bytes.byteLength}`);
  return new DataView(bytes.buffer, bytes.byteOffset, 8).getFloat64(0, true);
}

/**
 * Encodes a uint64 as 8 little-endian bytes (`fixed64`).
 *
 * @param value Unsigned 64-bit integer value.
 */
export function uint64ToFixed64(value: bigint): Uint8Array<ArrayBuffer> {
  const buf = new Uint8Array(new ArrayBuffer(8));
  new DataView(buf.buffer).setBigUint64(0, value, true);
  return buf;
}

/**
 * Encodes an int64 as 8 little-endian bytes (`sfixed64`).
 *
 * @param value Signed 64-bit integer value.
 */
export function int64ToFixed64(value: bigint): Uint8Array<ArrayBuffer> {
  const buf = new Uint8Array(new ArrayBuffer(8));
  new DataView(buf.buffer).setBigInt64(0, value, true);
  return buf;
}

/**
 * Encodes a float64 as 8 little-endian bytes (`double`).
 *
 * @param value 64-bit floating-point value.
 */
export function doubleToFixed64(value: number): Uint8Array<ArrayBuffer> {
  const buf = new Uint8Array(new ArrayBuffer(8));
  new DataView(buf.buffer).setFloat64(0, value, true);
  return buf;
}

/**
 * Decodes a packed repeated varint field payload (wire type `LEN`) into an array of `bigint` values.
 *
 * @param bytes Packed repeated varint payload bytes.
 */
export function decodePackedVarints(bytes: Uint8Array): bigint[] {
  const out: bigint[] = [];
  let pos = 0;
  while (pos < bytes.byteLength) {
    let result = 0n;
    let shift = 0n;
    let count = 0;
    for (;;) {
      if (pos >= bytes.byteLength) {
        throw new Error("Truncated varint in packed repeated field");
      }
      if (count >= 10) {
        throw new Error("Varint overflow in packed repeated field");
      }
      const b = bytes[pos++];
      result |= BigInt(b & 0x7f) << shift;
      count++;
      if ((b & 0x80) === 0) break;
      shift += 7n;
    }
    out.push(BigInt.asUintN(64, result));
  }
  return out;
}

/**
 * Decodes a packed repeated fixed32 field payload (wire type `LEN`) into 4-byte slices.
 *
 * @param bytes Packed repeated fixed32 payload bytes.
 */
export function decodePackedFixed32(bytes: Uint8Array): Uint8Array<ArrayBuffer>[] {
  if (bytes.byteLength % 4 !== 0) {
    throw new Error(`Invalid packed fixed32 byte length: ${bytes.byteLength}`);
  }
  const out: Uint8Array<ArrayBuffer>[] = [];
  for (let i = 0; i < bytes.byteLength; i += 4) {
    const slice = new Uint8Array(new ArrayBuffer(4));
    slice.set(bytes.subarray(i, i + 4));
    out.push(slice);
  }
  return out;
}

/**
 * Decodes a packed repeated fixed64 field payload (wire type `LEN`) into 8-byte slices.
 *
 * @param bytes Packed repeated fixed64 payload bytes.
 */
export function decodePackedFixed64(bytes: Uint8Array): Uint8Array<ArrayBuffer>[] {
  if (bytes.byteLength % 8 !== 0) {
    throw new Error(`Invalid packed fixed64 byte length: ${bytes.byteLength}`);
  }
  const out: Uint8Array<ArrayBuffer>[] = [];
  for (let i = 0; i < bytes.byteLength; i += 8) {
    const slice = new Uint8Array(new ArrayBuffer(8));
    slice.set(bytes.subarray(i, i + 8));
    out.push(slice);
  }
  return out;
}
