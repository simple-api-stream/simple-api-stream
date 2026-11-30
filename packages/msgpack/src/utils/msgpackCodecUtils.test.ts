import { describe, expect, it } from "vitest";
import {
  concatBytes,
  decodeTimestamp,
  encodeArrayHeader,
  encodeBytes,
  encodeExt,
  encodeInteger,
  encodeMapHeader,
  encodeString,
  encodeTimestamp,
} from "./msgpackCodecUtils.js";

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const clean = hex.replace(/\s+/g, "");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

describe("msgpackCodecUtils", () => {
  it("encodes all integer, string, bytes, array, map, ext, and timestamp size tiers", () => {
    expect(encodeInteger(0)).toEqual(new Uint8Array([0x00]));
    expect(encodeInteger(127)).toEqual(new Uint8Array([0x7f]));
    expect(encodeInteger(200)).toEqual(new Uint8Array([0xcc, 200]));
    expect(encodeInteger(1000)).toEqual(hexToBytes("cd03e8"));
    expect(encodeInteger(100000)).toEqual(hexToBytes("ce000186a0"));
    expect(encodeInteger(0x100000000)).toEqual(hexToBytes("cf0000000100000000"));
    expect(encodeInteger(-1)).toEqual(new Uint8Array([0xff]));
    expect(encodeInteger(-32)).toEqual(new Uint8Array([0xe0]));
    expect(encodeInteger(-100)).toEqual(new Uint8Array([0xd0, 0x9c]));
    expect(encodeInteger(-1000)).toEqual(hexToBytes("d1fc18"));
    expect(encodeInteger(-100000)).toEqual(hexToBytes("d2fffe7960"));
    expect(encodeInteger(-0x100000000)).toEqual(hexToBytes("d3ffffffff00000000"));

    expect(encodeInteger(100n)).toEqual(new Uint8Array([100]));
    expect(encodeInteger(0xffffffffffffffffn)).toEqual(hexToBytes("cfffffffffffffffff"));
    expect(encodeInteger(-100n)).toEqual(new Uint8Array([0xd0, 0x9c]));
    expect(encodeInteger(-0x8000000000000000n)).toEqual(hexToBytes("d38000000000000000"));
    expect(() => encodeInteger(1n << 65n)).toThrow(RangeError);

    expect(encodeString("")).toEqual(new Uint8Array([0xa0]));
    expect(encodeString("a".repeat(32))[0]).toBe(0xd9);
    expect(encodeString("a".repeat(256))[0]).toBe(0xda);
    expect(encodeString("a".repeat(65536))[0]).toBe(0xdb);

    expect(encodeBytes(new Uint8Array(0))).toEqual(new Uint8Array([0xc4, 0]));
    expect(encodeBytes(new Uint8Array(256))[0]).toBe(0xc5);
    expect(encodeBytes(new Uint8Array(65536))[0]).toBe(0xc6);

    expect(encodeArrayHeader(3)).toEqual(new Uint8Array([0x93]));
    expect(encodeArrayHeader(20)[0]).toBe(0xdc);
    expect(encodeArrayHeader(70000)[0]).toBe(0xdd);
    expect(encodeMapHeader(3)).toEqual(new Uint8Array([0x83]));
    expect(encodeMapHeader(20)[0]).toBe(0xde);
    expect(encodeMapHeader(70000)[0]).toBe(0xdf);

    expect(encodeExt(1, new Uint8Array(1))[0]).toBe(0xd4);
    expect(encodeExt(1, new Uint8Array(2))[0]).toBe(0xd5);
    expect(encodeExt(1, new Uint8Array(4))[0]).toBe(0xd6);
    expect(encodeExt(1, new Uint8Array(8))[0]).toBe(0xd7);
    expect(encodeExt(1, new Uint8Array(16))[0]).toBe(0xd8);
    expect(encodeExt(1, new Uint8Array(0))).toEqual(new Uint8Array([0xc7, 0, 1]));
    expect(encodeExt(1, new Uint8Array(3))[0]).toBe(0xc7);
    expect(encodeExt(1, new Uint8Array(300))[0]).toBe(0xc8);
    expect(encodeExt(1, new Uint8Array(70000))[0]).toBe(0xc9);

    const t32 = new Date("2026-11-30T00:00:00.000Z");
    const t64 = new Date("2026-11-30T00:00:00.500Z");
    const t96 = new Date("1960-01-01T00:00:00.250Z");
    expect(encodeTimestamp(t32).byteLength).toBe(4);
    expect(decodeTimestamp(encodeTimestamp(t32))?.getTime()).toBe(t32.getTime());
    expect(encodeTimestamp(t64).byteLength).toBe(8);
    expect(decodeTimestamp(encodeTimestamp(t64))?.getTime()).toBe(t64.getTime());
    expect(encodeTimestamp(t96).byteLength).toBe(12);
    expect(decodeTimestamp(encodeTimestamp(t96))?.getTime()).toBe(t96.getTime());
    expect(decodeTimestamp(new Uint8Array([1, 2]))).toBeNull();

    // Invalid nanoseconds (>= 1_000_000_000) in 64-bit & 96-bit timestamps
    const badTs64 = new Uint8Array(8);
    new DataView(badTs64.buffer).setBigUint64(0, 1_000_000_000n << 34n, false);
    expect(decodeTimestamp(badTs64)).toBeNull();

    const badTs96Ns = new Uint8Array(12);
    new DataView(badTs96Ns.buffer).setUint32(0, 1_000_000_000, false);
    expect(decodeTimestamp(badTs96Ns)).toBeNull();

    // Out-of-Date-range seconds in 96-bit timestamp
    const badTs96High = new Uint8Array(12);
    new DataView(badTs96High.buffer).setBigInt64(4, 10_000_000_000_000n, false);
    expect(decodeTimestamp(badTs96High)).toBeNull();

    const badTs96Low = new Uint8Array(12);
    new DataView(badTs96Low.buffer).setBigInt64(4, -10_000_000_000_000n, false);
    expect(decodeTimestamp(badTs96Low)).toBeNull();

    expect(concatBytes([])).toEqual(new Uint8Array(0));
    expect(concatBytes([new Uint8Array([1])])).toEqual(new Uint8Array([1]));
  });
});
