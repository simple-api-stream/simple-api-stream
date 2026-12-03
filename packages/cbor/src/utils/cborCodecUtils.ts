/**
 * Decodes an IEEE 754 binary16 (half-precision) unsigned 16-bit integer to a JS `number`.
 * @param bits Unsigned 16-bit IEEE 754 binary16 bit pattern.
 */
export function decodeFloat16(bits: number): number {
  const sign = (bits & 0x8000) !== 0 ? -1 : 1;
  const exp = (bits >> 10) & 0x1f;
  const mant = bits & 0x03ff;

  if (exp === 0) {
    return sign * mant * (2 ** -24);
  }
  if (exp === 31) {
    return mant === 0 ? sign * Infinity : NaN;
  }
  return sign * (1024 + mant) * (2 ** (exp - 25));
}

const f32Buf = new ArrayBuffer(8);
const f32View = new DataView(f32Buf);

/**
 * Encodes a JS `number` into an IEEE 754 binary16 (half-precision) unsigned 16-bit integer
 * using round-to-nearest-even.
 * @param value Numeric value to encode.
 */
export function encodeFloat16(value: number): number {
  if (Number.isNaN(value)) return 0x7e00;
  f32View.setFloat32(0, value, false);
  const bits = f32View.getUint32(0, false);
  const sign = (bits >> 16) & 0x8000;
  const exp = (bits >> 23) & 0xff;
  const mant = bits & 0x7fffff;

  if (exp === 0xff) {
    // Infinity (NaN already handled above)
    return sign | 0x7c00;
  }

  const unbiased = exp - 127;
  if (unbiased > 15) {
    // Overflow to infinity
    return sign | 0x7c00;
  }
  if (unbiased < -25) {
    // Underflow to signed zero
    return sign;
  }
  if (unbiased < -14) {
    // Subnormal half-precision with round-to-nearest-even (unbiased in -25..-15)
    const shift = -1 - unbiased;
    const fullMant = 0x800000 | mant;
    const halfMant = fullMant >>> shift;
    const remainder = fullMant & ((1 << shift) - 1);
    const half = 1 << (shift - 1);
    const roundUp = remainder > half || (remainder === half && (halfMant & 1) === 1);
    return sign | (halfMant + (roundUp ? 1 : 0));
  }

  // Normal half-precision with round-to-nearest-even (unbiased in -14..15)
  const halfExp = (unbiased + 15) << 10;
  const halfMant = mant >>> 13;
  const remainder = mant & 0x1fff;
  const roundUp = remainder > 0x1000 || (remainder === 0x1000 && (halfMant & 1) === 1);
  return sign | ((halfExp | halfMant) + (roundUp ? 1 : 0));
}

/**
 * Encodes a CBOR head (major type 0..7 + unsigned integer argument) into a `Uint8Array`.
 * @param majorType CBOR major type (`0..7`).
 * @param value Non-negative integer argument to encode in the head.
 */
export function encodeHead(majorType: number, value: number | bigint): Uint8Array {
  const mt = (majorType & 0x07) << 5;
  if (typeof value === "number") {
    if (value < 24) {
      return new Uint8Array([mt | value]);
    }
    if (value <= 0xff) {
      return new Uint8Array([mt | 24, value]);
    }
    if (value <= 0xffff) {
      const out = new Uint8Array(3);
      out[0] = mt | 25;
      out[1] = (value >>> 8) & 0xff;
      out[2] = value & 0xff;
      return out;
    }
    if (value <= 0xffffffff) {
      const out = new Uint8Array(5);
      out[0] = mt | 26;
      const view = new DataView(out.buffer);
      view.setUint32(1, value, false);
      return out;
    }
    const out = new Uint8Array(9);
    out[0] = mt | 27;
    const view = new DataView(out.buffer);
    view.setBigUint64(1, BigInt(value), false);
    return out;
  }

  if (value < 24n) {
    return new Uint8Array([mt | Number(value)]);
  }
  if (value <= 0xffn) {
    return new Uint8Array([mt | 24, Number(value)]);
  }
  if (value <= 0xffffn) {
    const out = new Uint8Array(3);
    out[0] = mt | 25;
    const v = Number(value);
    out[1] = (v >>> 8) & 0xff;
    out[2] = v & 0xff;
    return out;
  }
  if (value <= 0xffffffffn) {
    const out = new Uint8Array(5);
    out[0] = mt | 26;
    const view = new DataView(out.buffer);
    view.setUint32(1, Number(value), false);
    return out;
  }
  const out = new Uint8Array(9);
  out[0] = mt | 27;
  const view = new DataView(out.buffer);
  view.setBigUint64(1, value, false);
  return out;
}

/**
 * Encodes a JS `number` as a CBOR float (Major Type 7, AI 25/26/27).
 * @param value Floating-point value to encode.
 * @param precision Optional IEEE 754 bit width (`16`, `32`, or `64`; defaults to `64`).
 */
export function encodeFloat(value: number, precision?: 16 | 32 | 64): Uint8Array {
  if (precision === 16) {
    const out = new Uint8Array(3);
    out[0] = 0xf9;
    const h = encodeFloat16(value);
    out[1] = (h >>> 8) & 0xff;
    out[2] = h & 0xff;
    return out;
  }
  if (precision === 32) {
    const out = new Uint8Array(5);
    out[0] = 0xfa;
    new DataView(out.buffer).setFloat32(1, value, false);
    return out;
  }
  const out = new Uint8Array(9);
  out[0] = 0xfb;
  new DataView(out.buffer).setFloat64(1, value, false);
  return out;
}

/**
 * Converts a non-negative `bigint` to a minimal big-endian `Uint8Array` (for CBOR Tags 2 and 3).
 * @param value Non-negative `bigint` value to convert.
 */
export function bigintToBytes(value: bigint): Uint8Array {
  if (value === 0n) return new Uint8Array(0);
  let hex = value.toString(16);
  if (hex.length % 2 !== 0) hex = `0${hex}`;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/**
 * Converts a big-endian `Uint8Array` to a non-negative `bigint` (for CBOR Tags 2 and 3).
 * @param bytes Big-endian unsigned integer bytes.
 */
export function bytesToBigint(bytes: Uint8Array): bigint {
  let result = 0n;
  for (let i = 0; i < bytes.length; i++) {
    result = (result << 8n) | BigInt(bytes[i]);
  }
  return result;
}

/**
 * Concatenates multiple `Uint8Array` chunks into a single `Uint8Array`.
 * @param chunks Ordered list of byte chunks to concatenate.
 */
export function concatBytes(chunks: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  if (chunks.length === 0) return new Uint8Array(0);
  if (chunks.length === 1) return new Uint8Array(chunks[0]);
  let total = 0;
  for (const c of chunks) total += c.byteLength;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}
