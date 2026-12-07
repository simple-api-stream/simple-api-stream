import { describe, expect, it } from "vitest";
import type { TarHeader } from "./event-interface/index.js";
import {
  BinaryToEventParserError,
  TAR_BLOCK_SIZE,
  applyPaxHeaders,
  decodeTarHeader,
  encodeTarHeaderBlocks,
  isZeroBlock,
  parsePaxRecords,
} from "./header.js";

const enc = new TextEncoder();

function baseHeader(overrides?: Partial<TarHeader>): TarHeader {
  return {
    name: "hello.txt",
    mode: 0o644,
    uid: 1000,
    gid: 1000,
    size: 5,
    mtime: new Date(1700000000 * 1000),
    type: "file",
    linkname: "",
    uname: "alice",
    gname: "staff",
    devmajor: 0,
    devminor: 0,
    ...overrides,
  };
}

function fixChecksum(block: Uint8Array): void {
  block.fill(0x20, 148, 156);
  let sum = 0;
  for (let i = 0; i < TAR_BLOCK_SIZE; i++) sum += block[i];
  const oct = sum.toString(8).padStart(6, "0");
  block.set(enc.encode(oct), 148);
  block[154] = 0;
  block[155] = 0x20;
}

describe("header (tar)", () => {
  it("detects zero blocks", () => {
    const zero = new Uint8Array(TAR_BLOCK_SIZE);
    expect(isZeroBlock(zero)).toBe(true);
    zero[511] = 1;
    expect(isZeroBlock(zero)).toBe(false);
  });

  it("encodes and decodes standard USTAR headers and split prefix paths", () => {
    const h = baseHeader({ name: "a".repeat(80) + "/" + "b".repeat(80) });
    const blocks = encodeTarHeaderBlocks(h);
    expect(blocks.byteLength).toBe(TAR_BLOCK_SIZE);
    const decoded = decodeTarHeader(blocks);
    expect(decoded.typeflag).toBe("0");
    expect(decoded.header).toEqual(h);
  });

  it("handles non-USTAR magic, trailing space in octal, signed checksum, unknown typeflag, and GNU base-256 numbers", () => {
    const block = encodeTarHeaderBlocks(baseHeader({ type: "Z" }));
    // Clear ustar magic, zero devmajor (empty octal field), and write octal with space delimiter
    block.fill(0, 257, 265);
    block.fill(0, 329, 337);
    block.set(enc.encode("000010 0"), 100);
    // Base-256 positive size = 4096 (0x80 ... 0x10 0x00)
    block.fill(0, 124, 136);
    block[124] = 0x80;
    block[134] = 0x10;
    block[135] = 0x00;
    // Base-256 negative uid = -1 (0xff ... 0xff)
    block.fill(0xff, 108, 116);
    // Compute signed checksum (using high-bit bytes >= 128)
    block.fill(0x20, 148, 156);
    let signedSum = 0;
    for (let i = 0; i < TAR_BLOCK_SIZE; i++) {
      signedSum += block[i] < 128 ? block[i] : block[i] - 256;
    }
    block.set(enc.encode(signedSum.toString(8).padStart(6, "0")), 148);
    block[154] = 0;
    block[155] = 0x20;

    const decoded = decodeTarHeader(block);
    expect(decoded.header.mode).toBe(8);
    expect(decoded.header.size).toBe(4096);
    expect(decoded.header.uid).toBe(-1);
    expect(decoded.header.type).toBe("Z");
  });

  it("throws on invalid checksum, invalid octal, and unsafe base-256 integer", () => {
    const badSum = encodeTarHeaderBlocks(baseHeader());
    badSum[0] = 0x58; // corrupt after checksum
    expect(() => decodeTarHeader(badSum)).toThrow(BinaryToEventParserError);

    const badOctal = encodeTarHeaderBlocks(baseHeader());
    badOctal.set(enc.encode("0000999\0"), 100);
    fixChecksum(badOctal);
    expect(() => decodeTarHeader(badOctal)).toThrow(/Invalid octal/);

    const hugeBase256 = encodeTarHeaderBlocks(baseHeader());
    hugeBase256.fill(0x7f, 124, 136);
    hugeBase256[124] = 0x80 | 0x3f;
    fixChecksum(hugeBase256);
    expect(() => decodeTarHeader(hugeBase256)).toThrow(/safe integer/);
  });

  it("emits PAX extended headers automatically for non-ASCII, unsplittable long paths, >8GiB size, sub-second mtime, and custom pax", () => {
    // Long unsplittable path (>100 chars without '/') + long non-ASCII metadata + fractional mtime + >8GiB size + custom pax
    const h = baseHeader({
      name: "x".repeat(120),
      linkname: "日本語リンク",
      size: 0o77777777777 + 1,
      mtime: new Date(1700000000123),
      uname: "ユーザー",
      gname: "グループ",
      pax: { "SCHILY.xattr.user.test": "ok" },
    });
    const blocks = encodeTarHeaderBlocks(h);
    expect(blocks.byteLength).toBeGreaterThan(TAR_BLOCK_SIZE);

    const paxHeader = decodeTarHeader(blocks.subarray(0, TAR_BLOCK_SIZE));
    expect(paxHeader.typeflag).toBe("x");
    const paxBytes = blocks.subarray(TAR_BLOCK_SIZE, TAR_BLOCK_SIZE + paxHeader.header.size);
    const pax = parsePaxRecords(paxBytes);
    expect(pax.path).toBe(h.name);
    expect(pax.linkpath).toBe(h.linkname);
    expect(pax.size).toBe(String(h.size));
    expect(pax.uname).toBe(h.uname);
    expect(pax.gname).toBe(h.gname);
    expect(pax["SCHILY.xattr.user.test"]).toBe("ok");

    // Path > 256 bytes also forces PAX
    const veryLong = encodeTarHeaderBlocks(baseHeader({ name: "a/".repeat(140) + "file.txt" }));
    expect(decodeTarHeader(veryLong.subarray(0, TAR_BLOCK_SIZE)).typeflag).toBe("x");
  });

  it("parses and applies PAX records and rejects malformed PAX data", () => {
    const pax = parsePaxRecords(
      enc.encode("12 uid=2000\n12 gid=3000\n13 uname=bob\n14 gname=devs\n16 linkpath=tgt\n13 size=1234\n"),
    );
    const applied = applyPaxHeaders(baseHeader(), pax);
    expect(applied.uid).toBe(2000);
    expect(applied.gid).toBe(3000);
    expect(applied.uname).toBe("bob");
    expect(applied.gname).toBe("devs");
    expect(applied.linkname).toBe("tgt");
    expect(applied.size).toBe(1234);

    expect(() => parsePaxRecords(enc.encode("badrecord"))).toThrow(BinaryToEventParserError);
    expect(() => parsePaxRecords(enc.encode("999 a=b\n"))).toThrow(BinaryToEventParserError);
    expect(() => parsePaxRecords(enc.encode("6 a=bx"))).toThrow(BinaryToEventParserError);
    expect(() => parsePaxRecords(enc.encode("7 noeq\n"))).toThrow(BinaryToEventParserError);
    expect(() => applyPaxHeaders(baseHeader(), { size: "not-a-number" })).toThrow(/PAX size/);
    expect(() => applyPaxHeaders(baseHeader(), { mtime: "not-a-number" })).toThrow(/PAX mtime/);
  });
});
