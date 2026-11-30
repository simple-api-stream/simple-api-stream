import { describe, expect, it } from "vitest";
import { bigintToBytes, bytesToBigint, concatBytes, decodeFloat16, encodeFloat16, encodeHead } from "./cborCodecUtils.js";

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/\s+/g, "");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

describe("cborCodecUtils", () => {
  it("encodes and decodes float16 edge cases", () => {
    expect(decodeFloat16(0x0000)).toBe(0);
    expect(Object.is(decodeFloat16(0x8000), -0)).toBe(true);
    expect(decodeFloat16(0x3c00)).toBe(1);
    expect(decodeFloat16(0x3e00)).toBe(1.5);
    expect(decodeFloat16(0x7c00)).toBe(Infinity);
    expect(decodeFloat16(0xfc00)).toBe(-Infinity);
    expect(Number.isNaN(decodeFloat16(0x7e00))).toBe(true);
    expect(decodeFloat16(0x0001)).toBeCloseTo(2 ** -24, 12);

    expect(encodeFloat16(NaN)).toBe(0x7e00);
    expect(encodeFloat16(Infinity)).toBe(0x7c00);
    expect(encodeFloat16(-Infinity)).toBe(0xfc00);
    expect(encodeFloat16(100000)).toBe(0x7c00);
    expect(encodeFloat16(1e-10)).toBe(0x0000);
    expect(encodeFloat16(-1e-10)).toBe(0x8000);
    expect(decodeFloat16(encodeFloat16(1.5))).toBe(1.5);
    expect(decodeFloat16(encodeFloat16(2 ** -20))).toBeCloseTo(2 ** -20, 10);

    // IEEE 754 round-to-nearest-even boundary cases
    expect(encodeFloat16(1.0006)).toBe(0x3c01); // 1.0009765625
    expect(encodeFloat16(1 + 2 ** -11)).toBe(0x3c00); // midpoint ties to even (0)
    expect(encodeFloat16(1 + 3 * (2 ** -11))).toBe(0x3c02); // midpoint ties to even (2)
    expect(encodeFloat16(65520)).toBe(0x7c00); // rounds up to Infinity
    expect(encodeFloat16(2 ** -25)).toBe(0x0000); // subnormal tie to even (0)
    expect(encodeFloat16(3 * (2 ** -25))).toBe(0x0002); // subnormal tie to even (2)
    expect(encodeFloat16(2 ** -25 * 1.1)).toBe(0x0001); // subnormal rounds up to 2^-24
  });

  it("handles encodeHead for number and bigint sizes and bigint byte conversions", () => {
    expect(encodeHead(0, 23)).toEqual(new Uint8Array([23]));
    expect(encodeHead(0, 24)).toEqual(new Uint8Array([24, 24]));
    expect(encodeHead(0, 1000)).toEqual(hexToBytes("1903e8"));
    expect(encodeHead(0, 1000000)).toEqual(hexToBytes("1a000f4240"));
    expect(encodeHead(0, 0x100000000)).toEqual(hexToBytes("1b0000000100000000"));

    expect(encodeHead(0, 5n)).toEqual(new Uint8Array([5]));
    expect(encodeHead(0, 200n)).toEqual(new Uint8Array([24, 200]));
    expect(encodeHead(0, 1000n)).toEqual(hexToBytes("1903e8"));
    expect(encodeHead(0, 1000000n)).toEqual(hexToBytes("1a000f4240"));
    expect(encodeHead(0, 0xffffffffffffffffn)).toEqual(hexToBytes("1bffffffffffffffff"));

    expect(bigintToBytes(0n)).toEqual(new Uint8Array(0));
    expect(bytesToBigint(bigintToBytes(0x123n))).toBe(0x123n);
    expect(bytesToBigint(bigintToBytes(0x1234n))).toBe(0x1234n);
    expect(concatBytes([])).toEqual(new Uint8Array(0));
    expect(concatBytes([new Uint8Array([1])])).toEqual(new Uint8Array([1]));
  });
});
