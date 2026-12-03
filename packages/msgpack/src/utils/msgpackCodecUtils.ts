const MAX_UINT64 = 0xffffffffffffffffn;
const MIN_INT64 = -0x8000000000000000n;
const MAX_UINT32 = 0xffffffff;
const textEncoder = new TextEncoder();

/**
 * Concatenates multiple `Uint8Array` chunks into a single `Uint8Array<ArrayBuffer>`.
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

/**
 * Encodes an integer (`number` or `bigint`) into its minimal MessagePack representation.
 * @param value Integer value to encode.
 */
export function encodeInteger(value: number | bigint): Uint8Array {
  if (typeof value === "number") {
    if (value >= 0) {
      if (value <= 0x7f) return new Uint8Array([value]);
      if (value <= 0xff) return new Uint8Array([0xcc, value]);
      if (value <= 0xffff) {
        const out = new Uint8Array(3);
        out[0] = 0xcd;
        out[1] = (value >>> 8) & 0xff;
        out[2] = value & 0xff;
        return out;
      }
      if (value <= MAX_UINT32) {
        const out = new Uint8Array(5);
        out[0] = 0xce;
        new DataView(out.buffer).setUint32(1, value, false);
        return out;
      }
      const out = new Uint8Array(9);
      out[0] = 0xcf;
      new DataView(out.buffer).setBigUint64(1, BigInt(value), false);
      return out;
    }
    if (value >= -32) return new Uint8Array([value & 0xff]);
    if (value >= -128) return new Uint8Array([0xd0, value & 0xff]);
    if (value >= -32768) {
      const out = new Uint8Array(3);
      out[0] = 0xd1;
      new DataView(out.buffer).setInt16(1, value, false);
      return out;
    }
    if (value >= -2147483648) {
      const out = new Uint8Array(5);
      out[0] = 0xd2;
      new DataView(out.buffer).setInt32(1, value, false);
      return out;
    }
    const out = new Uint8Array(9);
    out[0] = 0xd3;
    new DataView(out.buffer).setBigInt64(1, BigInt(value), false);
    return out;
  }

  if (value > MAX_UINT64 || value < MIN_INT64) {
    throw new RangeError(`MessagePack integer out of 64-bit range: ${value.toString()}`);
  }
  if (value >= 0n) {
    if (value <= 0xffffffffn) return encodeInteger(Number(value));
    const out = new Uint8Array(9);
    out[0] = 0xcf;
    new DataView(out.buffer).setBigUint64(1, value, false);
    return out;
  }
  if (value >= -2147483648n) return encodeInteger(Number(value));
  const out = new Uint8Array(9);
  out[0] = 0xd3;
  new DataView(out.buffer).setBigInt64(1, value, false);
  return out;
}

/**
 * Encodes a floating-point number into MessagePack `float 32` (`0xca`) or `float 64` (`0xcb`).
 * @param value Floating-point value to encode.
 * @param precision Optional IEEE 754 bit width (`32` or `64`; defaults to `64`).
 */
export function encodeFloat(value: number, precision?: 32 | 64): Uint8Array {
  if (precision === 32) {
    const out = new Uint8Array(5);
    out[0] = 0xca;
    new DataView(out.buffer).setFloat32(1, value, false);
    return out;
  }
  const out = new Uint8Array(9);
  out[0] = 0xcb;
  new DataView(out.buffer).setFloat64(1, value, false);
  return out;
}

/**
 * Encodes a UTF-8 string into MessagePack `fixstr` / `str 8` / `str 16` / `str 32`.
 * @param value UTF-8 string to encode.
 */
export function encodeString(value: string): Uint8Array {
  const utf8 = textEncoder.encode(value);
  const len = utf8.byteLength;
  let head: Uint8Array;
  if (len <= 31) {
    head = new Uint8Array([0xa0 | len]);
  }
  else if (len <= 0xff) {
    head = new Uint8Array([0xd9, len]);
  }
  else if (len <= 0xffff) {
    head = new Uint8Array(3);
    head[0] = 0xda;
    head[1] = (len >>> 8) & 0xff;
    head[2] = len & 0xff;
  }
  else {
    head = new Uint8Array(5);
    head[0] = 0xdb;
    new DataView(head.buffer).setUint32(1, len, false);
  }
  if (len === 0) return head;
  const out = new Uint8Array(head.byteLength + len);
  out.set(head, 0);
  out.set(utf8, head.byteLength);
  return out;
}

/**
 * Encodes a `Uint8Array` into MessagePack `bin 8` / `bin 16` / `bin 32`.
 * @param value Binary byte array to encode.
 */
export function encodeBytes(value: Uint8Array): Uint8Array {
  const len = value.byteLength;
  let head: Uint8Array;
  if (len <= 0xff) {
    head = new Uint8Array([0xc4, len]);
  }
  else if (len <= 0xffff) {
    head = new Uint8Array(3);
    head[0] = 0xc5;
    head[1] = (len >>> 8) & 0xff;
    head[2] = len & 0xff;
  }
  else {
    head = new Uint8Array(5);
    head[0] = 0xc6;
    new DataView(head.buffer).setUint32(1, len, false);
  }
  if (len === 0) return head;
  const out = new Uint8Array(head.byteLength + len);
  out.set(head, 0);
  out.set(value, head.byteLength);
  return out;
}

/**
 * Encodes a MessagePack array header (`fixarray` / `array 16` / `array 32`).
 * @param length Number of elements in the array.
 */
export function encodeArrayHeader(length: number): Uint8Array {
  if (length <= 15) return new Uint8Array([0x90 | length]);
  if (length <= 0xffff) {
    const out = new Uint8Array(3);
    out[0] = 0xdc;
    out[1] = (length >>> 8) & 0xff;
    out[2] = length & 0xff;
    return out;
  }
  const out = new Uint8Array(5);
  out[0] = 0xdd;
  new DataView(out.buffer).setUint32(1, length, false);
  return out;
}

/**
 * Encodes a MessagePack map header (`fixmap` / `map 16` / `map 32`).
 * @param length Number of key-value pairs in the map.
 */
export function encodeMapHeader(length: number): Uint8Array {
  if (length <= 15) return new Uint8Array([0x80 | length]);
  if (length <= 0xffff) {
    const out = new Uint8Array(3);
    out[0] = 0xde;
    out[1] = (length >>> 8) & 0xff;
    out[2] = length & 0xff;
    return out;
  }
  const out = new Uint8Array(5);
  out[0] = 0xdf;
  new DataView(out.buffer).setUint32(1, length, false);
  return out;
}

/**
 * Encodes a MessagePack extension (`fixext 1/2/4/8/16` or `ext 8/16/32`).
 * @param extType Signed 8-bit MessagePack extension type code (`-128..127`).
 * @param data Raw extension payload bytes.
 */
export function encodeExt(extType: number, data: Uint8Array): Uint8Array {
  const len = data.byteLength;
  const typeByte = extType & 0xff;
  let head: Uint8Array;
  if (len === 1) head = new Uint8Array([0xd4, typeByte]);
  else if (len === 2) head = new Uint8Array([0xd5, typeByte]);
  else if (len === 4) head = new Uint8Array([0xd6, typeByte]);
  else if (len === 8) head = new Uint8Array([0xd7, typeByte]);
  else if (len === 16) head = new Uint8Array([0xd8, typeByte]);
  else if (len <= 0xff) head = new Uint8Array([0xc7, len, typeByte]);
  else if (len <= 0xffff) {
    head = new Uint8Array(4);
    head[0] = 0xc8;
    head[1] = (len >>> 8) & 0xff;
    head[2] = len & 0xff;
    head[3] = typeByte;
  }
  else {
    head = new Uint8Array(6);
    head[0] = 0xc9;
    new DataView(head.buffer).setUint32(1, len, false);
    head[5] = typeByte;
  }
  if (len === 0) return head;
  const out = new Uint8Array(head.byteLength + len);
  out.set(head, 0);
  out.set(data, head.byteLength);
  return out;
}

/**
 * Encodes a JS `Date` into MessagePack Timestamp extension payload (4, 8, or 12 bytes).
 * @param date JavaScript `Date` instance to encode.
 */
export function encodeTimestamp(date: Date): Uint8Array {
  const ms = date.getTime();
  const sec = Math.floor(ms / 1000);
  const ns = (ms - sec * 1000) * 1_000_000;

  if (sec >= 0 && sec <= MAX_UINT32 && ns === 0) {
    // timestamp 32
    const out = new Uint8Array(4);
    new DataView(out.buffer).setUint32(0, sec, false);
    return out;
  }
  if (sec >= 0 && sec <= 0x3ffffffff) {
    // timestamp 64: 30-bit nanoseconds + 34-bit seconds
    const out = new Uint8Array(8);
    const val = (BigInt(ns) << 34n) | BigInt(sec);
    new DataView(out.buffer).setBigUint64(0, val, false);
    return out;
  }
  // timestamp 96: uint32 nanoseconds + int64 seconds
  const out = new Uint8Array(12);
  const view = new DataView(out.buffer);
  view.setUint32(0, ns, false);
  view.setBigInt64(4, BigInt(sec), false);
  return out;
}

const MAX_TIMESTAMP_NSEC = 999_999_999;
const MAX_DATE_MS = 8_640_000_000_000_000n;

/**
 * Decodes a MessagePack Timestamp extension payload (4, 8, or 12 bytes) into a JS `Date`.
 * Returns `null` if the payload length is invalid, nanoseconds exceed `999_999_999`,
 * or the resulting timestamp is outside the valid JavaScript `Date` range.
 * @param data Raw MessagePack Timestamp extension payload bytes.
 */
export function decodeTimestamp(data: Uint8Array): Date | null {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (data.byteLength === 4) {
    const sec = view.getUint32(0, false);
    return new Date(sec * 1000);
  }
  if (data.byteLength === 8) {
    const raw = view.getBigUint64(0, false);
    const ns = Number(raw >> 34n);
    if (ns > MAX_TIMESTAMP_NSEC) return null;
    const sec = Number(raw & 0x3ffffffffn);
    return new Date(sec * 1000 + Math.floor(ns / 1_000_000));
  }
  if (data.byteLength === 12) {
    const ns = view.getUint32(0, false);
    if (ns > MAX_TIMESTAMP_NSEC) return null;
    const sec = view.getBigInt64(4, false);
    const ms = sec * 1000n + BigInt(Math.floor(ns / 1_000_000));
    if (ms < -MAX_DATE_MS || ms > MAX_DATE_MS) return null;
    return new Date(Number(ms));
  }
  return null;
}
