import { describe, expect, it } from "vitest";
import { ResponseStreamError } from "@simple-api-stream/core";
import {
  CBORBinaryToSACBEventWritableStream,
  CBORBinaryToSACBParser,
  CBORBinaryToSACBParserError,
  CBORBinaryToSACBTransformStream,
  CBORSimpleValue,
  CBORTaggedValue,
  ObjectToSACBTransformStream,
  ObjectToSACBTransformStreamError,
  ResolveToSACBReadableStream,
  SACBToCBORBinaryTransformStream,
  SACBToCBORBinaryTransformStreamError,
  SACBToObjectTransformStream,
  SACBToObjectTransformStreamError,
  events,
  parseCBORResponse,
  streams,
} from "./index.js";
import { bigintToBytes, bytesToBigint, concatBytes, decodeFloat16, encodeFloat16, encodeHead } from "./cborCodecUtils.js";

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/\s+/g, "");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesStream(bytes: Uint8Array, chunkSize = bytes.byteLength || 1): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (let i = 0; i < bytes.byteLength; i += chunkSize) {
        controller.enqueue(bytes.subarray(i, i + chunkSize));
      }
      controller.close();
    },
  });
}

async function decodeCBOR<T = unknown>(
  hexOrBytes: string | Uint8Array,
  options?: {
    chunkSize?: number
    parser?: ConstructorParameters<typeof CBORBinaryToSACBTransformStream>[0]
    object?: ConstructorParameters<typeof SACBToObjectTransformStream>[0]
  },
): Promise<T[]> {
  const bytes = typeof hexOrBytes === "string" ? hexToBytes(hexOrBytes) : hexOrBytes;
  const stream = bytesStream(bytes, options?.chunkSize)
    .pipeThrough(new CBORBinaryToSACBTransformStream(options?.parser))
    .pipeThrough(new SACBToObjectTransformStream<T>(options?.object));
  return Array.fromAsync(stream);
}

async function encodeToBytes(
  values: unknown[],
  objOptions?: ConstructorParameters<typeof ObjectToSACBTransformStream>[0],
  binOptions?: ConstructorParameters<typeof SACBToCBORBinaryTransformStream>[0],
): Promise<Uint8Array<ArrayBuffer>> {
  const src = new ReadableStream({
    start(controller) {
      for (const v of values) controller.enqueue(v);
      controller.close();
    },
  });
  const chunks = await Array.fromAsync(
    src
      .pipeThrough(new ObjectToSACBTransformStream(objOptions))
      .pipeThrough(new SACBToCBORBinaryTransformStream(binOptions)),
  );
  return concatBytes(chunks);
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

describe("CBORBinaryToSACBParser & CBORBinaryToSACBTransformStream", () => {
  it("parses RFC 8949 test vectors across all major types with 1-byte chunking", async () => {
    // Major 0: unsigned ints
    expect(await decodeCBOR("00", { chunkSize: 1 })).toEqual([0]);
    expect(await decodeCBOR("17", { chunkSize: 1 })).toEqual([23]);
    expect(await decodeCBOR("1818", { chunkSize: 1 })).toEqual([24]);
    expect(await decodeCBOR("1903e8", { chunkSize: 1 })).toEqual([1000]);
    expect(await decodeCBOR("1a000f4240", { chunkSize: 1 })).toEqual([1000000]);
    expect(await decodeCBOR("1b000000e8d4a51000", { chunkSize: 1 })).toEqual([1000000000000]);
    expect(await decodeCBOR("1bffffffffffffffff", { chunkSize: 1 })).toEqual([18446744073709551615n]);

    // Major 1: negative ints
    expect(await decodeCBOR("20", { chunkSize: 1 })).toEqual([-1]);
    expect(await decodeCBOR("3863", { chunkSize: 1 })).toEqual([-100]);
    expect(await decodeCBOR("3903e7", { chunkSize: 1 })).toEqual([-1000]);
    expect(await decodeCBOR("3b001fffffffffffff", { chunkSize: 1 })).toEqual([-9007199254740992n]);
    expect(await decodeCBOR("3bffffffffffffffff", { chunkSize: 1 })).toEqual([-18446744073709551616n]);
    // 64-bit negative int fitting in safe number
    expect(await decodeCBOR("3b0000000000000009", { chunkSize: 1 })).toEqual([-10]);

    // Major 2: byte strings (definite, 64-bit length fitting safe integer, & indefinite)
    expect(await decodeCBOR("4401020304", { chunkSize: 1 })).toEqual([new Uint8Array([1, 2, 3, 4])]);
    expect(await decodeCBOR("5b0000000000000002aabb", { chunkSize: 1 })).toEqual([new Uint8Array([0xaa, 0xbb])]);
    expect(await decodeCBOR("5f42010243030405ff", { chunkSize: 1 })).toEqual([new Uint8Array([1, 2, 3, 4, 5])]);

    // Major 3: text strings (definite & indefinite, UTF-8)
    expect(await decodeCBOR("60", { chunkSize: 1 })).toEqual([""]);
    expect(await decodeCBOR("6449455446", { chunkSize: 1 })).toEqual(["IETF"]);
    expect(await decodeCBOR("7f657374726561646d696e67ff", { chunkSize: 1 })).toEqual(["streaming"]);

    // Major 4: arrays (empty, definite, indefinite)
    expect(await decodeCBOR("80", { chunkSize: 1 })).toEqual([[]]);
    expect(await decodeCBOR("8301820203820405", { chunkSize: 1 })).toEqual([[1, [2, 3], [4, 5]]]);
    expect(await decodeCBOR("9f018202039f0405ffff", { chunkSize: 1 })).toEqual([[1, [2, 3], [4, 5]]]);

    // Major 5: maps (empty, definite, indefinite, non-string keys)
    expect(await decodeCBOR("a0", { chunkSize: 1 })).toEqual([{}]);
    expect(await decodeCBOR("a26161016162820203", { chunkSize: 1 })).toEqual([{ a: 1, b: [2, 3] }]);
    expect(await decodeCBOR("bf61610161629f0203ffff", { chunkSize: 1 })).toEqual([{ a: 1, b: [2, 3] }]);
    const [nonStrMap] = await decodeCBOR<Map<unknown, unknown>>("a201020304", { chunkSize: 1 });
    expect(nonStrMap).toBeInstanceOf(Map);
    expect(nonStrMap.get(1)).toBe(2);
    expect(nonStrMap.get(3)).toBe(4);

    // Major 6: tags (0=ISO Date, 1=Epoch Date, 2=+bignum, 3=-bignum, unknown)
    const [d0] = await decodeCBOR<Date>("c074323031332d30332d32315432303a30343a30305a", { chunkSize: 1 });
    expect(d0).toBeInstanceOf(Date);
    expect(d0.toISOString()).toBe("2013-03-21T20:04:00.000Z");

    const [d1] = await decodeCBOR<Date>("c11a514b67b0", { chunkSize: 1 });
    expect(d1).toBeInstanceOf(Date);
    expect(d1.getTime()).toBe(1363896240000);

    expect(await decodeCBOR("c249010000000000000000", { chunkSize: 1 })).toEqual([18446744073709551616n]);
    expect(await decodeCBOR("c349010000000000000000", { chunkSize: 1 })).toEqual([-18446744073709551617n]);

    // Major 7: simple values, bool, null, undefined, float16/32/64
    expect(await decodeCBOR("f4", { chunkSize: 1 })).toEqual([false]);
    expect(await decodeCBOR("f5", { chunkSize: 1 })).toEqual([true]);
    expect(await decodeCBOR("f6", { chunkSize: 1 })).toEqual([null]);
    expect(await decodeCBOR("f7", { chunkSize: 1 })).toEqual([undefined]);
    expect(await decodeCBOR("f0", { chunkSize: 1 })).toEqual([new CBORSimpleValue(16)]);
    expect(await decodeCBOR("f8ff", { chunkSize: 1 })).toEqual([new CBORSimpleValue(255)]);
    expect(await decodeCBOR("f93e00", { chunkSize: 1 })).toEqual([1.5]);
    expect(await decodeCBOR("fa47c35000", { chunkSize: 1 })).toEqual([100000]);
    expect(await decodeCBOR("fb3ff199999999999a", { chunkSize: 1 })).toEqual([1.1]);
  });

  it("supports multiple (CBOR sequences), skipDocument, status, and WritableStream", async () => {
    const seq = hexToBytes("010203");
    const ts = new CBORBinaryToSACBTransformStream({ multiple: true });
    const evs = await Array.fromAsync(bytesStream(seq, 1).pipeThrough(ts));
    expect(evs.filter(e => e.name === "startDocument")).toHaveLength(3);
    expect(evs.filter(e => e.name === "endDocument")).toHaveLength(3);
    expect(ts.status).toEqual({ state: "ended", offset: 3, depth: 0, documentCount: 3 });

    // Empty input is allowed in multiple mode
    expect(await decodeCBOR(new Uint8Array(0), { parser: { multiple: true } })).toEqual([]);

    // skipDocument
    const noDoc = await Array.fromAsync(
      bytesStream(hexToBytes("01")).pipeThrough(new CBORBinaryToSACBTransformStream({ skipDocument: true })),
    );
    expect(noDoc.map(e => e.name)).toEqual(["value"]);

    // WritableStream + empty chunk ignored
    const seen: string[] = [];
    const ws = new CBORBinaryToSACBEventWritableStream({
      onStartDocument: () => seen.push("startDoc"),
      onValue: e => seen.push(`val:${String(e.value)}`),
      onEndDocument: () => seen.push("endDoc"),
    });
    const writer = ws.getWriter();
    await writer.write(new Uint8Array(0));
    await writer.write(hexToBytes("05"));
    await writer.close();
    expect(seen).toEqual(["startDoc", "val:5", "endDoc"]);
    expect(ws.status.state).toBe("ended");
  });

  it("reports errors properly and supports errorToEvent", async () => {
    const cases: [string, string][] = [
      ["", "Empty CBOR input"],
      ["0102", "Unexpected trailing bytes"],
      ["18", "truncated item"],
      ["8201", "unclosed container"],
      ["c0", "dangling tag"],
      ["ff", "Unexpected break stop code at top level"],
      ["c0ff", "Unexpected break stop code after CBOR tag"],
      ["81ff", "Unexpected break stop code in definite-length container"],
      ["bf6161ff", "Unexpected break stop code in definite-length container"],
      ["5f01ff", "Invalid chunk inside indefinite-length string"],
      ["7f7fff", "Invalid chunk inside indefinite-length string"],
      ["7f62c328ff", "Invalid UTF-8 in indefinite-length text string"],
      ["62c328", "Invalid UTF-8 in text string"],
      ["1f", "Indefinite length not allowed"],
      ["3f", "Indefinite length not allowed"],
      ["df", "Indefinite length not allowed"],
      ["1c", "Invalid CBOR additional information"],
      ["fc", "Invalid CBOR additional information"],
      ["f810", "Invalid 1-byte CBOR simple value"],
      ["5bffffffffffffffff", "CBOR length exceeds MAX_SAFE_INTEGER"],
    ];

    for (const [hex, msg] of cases) {
      await expect(decodeCBOR(hex)).rejects.toThrow(msg);
    }

    // maxDepth
    await expect(decodeCBOR("81818100", { parser: { maxDepth: 2 } })).rejects.toThrow("Maximum CBOR nesting depth");

    // errorToEvent
    const evs = await Array.fromAsync(
      bytesStream(hexToBytes("ff")).pipeThrough(new CBORBinaryToSACBTransformStream({ errorToEvent: true })),
    );
    expect(evs.some(e => e.name === "error")).toBe(true);

    // Direct parser without onError throws synchronously, and ignores subsequent calls after error/ended
    const p = new CBORBinaryToSACBParser();
    expect(() => p.enqueue(hexToBytes("ff"))).toThrow(CBORBinaryToSACBParserError);
    p.enqueue(hexToBytes("01"));
    p.flush();
    expect(p.status.state).toBe("error");

    // WritableStream error callback
    let caught: unknown;
    const ws = new CBORBinaryToSACBEventWritableStream({
      onError: (err) => { caught = err; },
    });
    await expect(bytesStream(hexToBytes("ff")).pipeTo(ws)).rejects.toThrow(CBORBinaryToSACBParserError);
    expect(caught).toBeInstanceOf(CBORBinaryToSACBParserError);
  });
});

describe("ResolveToSACBReadableStream & SACBToCBORBinaryTransformStream", () => {
  it("builds and serializes all SACB event types (definite, indefinite, summarize)", async () => {
    const stream = new ResolveToSACBReadableStream((r) => {
      r.startDocument();
      r.startMap(2);
      r.valueString("arr");
      r.startArray(undefined, true);
      r.valueInteger(42);
      r.valueInteger(-100);
      r.valueInteger(0xffffffffffffffffn);
      r.valueInteger(-0x10000000000000000n);
      r.valueFloat(1.5, 16);
      r.valueFloat(2.5, 32);
      r.valueFloat(3.5, 64);
      r.valueBytes(new Uint8Array([0xde, 0xad]));
      r.valueBytes(new Uint8Array(0));
      r.valueString("");
      r.valueBoolean(true);
      r.valueBoolean(false);
      r.valueNull();
      r.valueUndefined();
      r.valueSimple(5);
      r.valueSimple(200);
      r.tag(100n);
      r.valueString("tagged");
      r.endArray();
      r.valueString("nested");
      r.startMap();
      r.valueInteger(1);
      r.valueString("one");
      r.endMap();
      r.endMap();
      r.endDocument();
    });

    const chunks = await Array.fromAsync(stream.pipeThrough(new SACBToCBORBinaryTransformStream({ summarize: true })));
    expect(chunks).toHaveLength(1);

    const decoded = await decodeCBOR<Record<string, unknown>>(chunks[0], {
      object: { preserveUnknownTags: true },
    });
    const obj = decoded[0];
    const arr = obj["arr"] as unknown[];
    expect(arr[0]).toBe(42);
    expect(arr[1]).toBe(-100);
    expect(arr[2]).toBe(0xffffffffffffffffn);
    expect(arr[3]).toBe(-0x10000000000000000n);
    expect(arr[4]).toBe(1.5);
    expect(arr[5]).toBe(2.5);
    expect(arr[6]).toBe(3.5);
    expect(arr[7]).toEqual(new Uint8Array([0xde, 0xad]));
    expect(arr[14]).toEqual(new CBORSimpleValue(5));
    expect(arr[15]).toEqual(new CBORSimpleValue(200));
    expect(arr[16]).toEqual(new CBORTaggedValue(100, "tagged"));
    expect((obj["nested"] as Map<unknown, unknown>).get(1)).toBe("one");

    // Imperative close, Symbol.dispose, cancel, and async error propagation
    const manual = new ResolveToSACBReadableStream();
    manual.valueNull();
    manual[Symbol.dispose]();
    manual.close(); // idempotent
    expect(await Array.fromAsync(manual)).toHaveLength(1);

    const cancelled = new ResolveToSACBReadableStream();
    await cancelled.cancel();
    cancelled.close();

    const failing = new ResolveToSACBReadableStream(() => Promise.reject(new Error("boom")));
    await expect(Array.fromAsync(failing)).rejects.toThrow("boom");

    // Async resolver rejects after stream is already cancelled
    let rejectDeferred!: (err: Error) => void;
    const cancelledReject = new ResolveToSACBReadableStream(() => new Promise<void>((_, reject) => {
      rejectDeferred = reject;
    }));
    await cancelledReject.cancel();
    rejectDeferred(new Error("ignored after cancel"));
    await Promise.resolve();
  });

  it("validates invalid SACB event sequences during serialization", async () => {
    const run = async (evs: unknown[], opts?: ConstructorParameters<typeof SACBToCBORBinaryTransformStream>[0]) => {
      const src = new ReadableStream({
        start(c) {
          for (const e of evs) c.enqueue(e);
          c.close();
        },
      });
      return Array.fromAsync(src.pipeThrough(new SACBToCBORBinaryTransformStream(opts)));
    };

    await expect(run([new events.StartArrayEvent(1), new events.StartDocumentEvent()])).rejects.toThrow(SACBToCBORBinaryTransformStreamError);
    await expect(run([new events.StartArrayEvent(1), new events.EndDocumentEvent()])).rejects.toThrow(SACBToCBORBinaryTransformStreamError);
    await expect(run([new events.ErrorEvent(new Error("x"))])).rejects.toThrow(SACBToCBORBinaryTransformStreamError);
    await expect(run([new events.TagEvent(-1)])).rejects.toThrow(SACBToCBORBinaryTransformStreamError);
    await expect(run([new events.TagEvent(-1n)])).rejects.toThrow(SACBToCBORBinaryTransformStreamError);
    await expect(run([new events.StartArrayEvent(-1)])).rejects.toThrow(SACBToCBORBinaryTransformStreamError);
    await expect(run([new events.StartArrayEvent(1), new events.TagEvent(1), new events.EndArrayEvent()])).rejects.toThrow(SACBToCBORBinaryTransformStreamError);
    await expect(run([new events.EndArrayEvent()])).rejects.toThrow(SACBToCBORBinaryTransformStreamError);
    await expect(run([new events.StartArrayEvent(2), new events.ValueNullEvent(), new events.EndArrayEvent()])).rejects.toThrow(SACBToCBORBinaryTransformStreamError);
    await expect(run([new events.StartArrayEvent(1), new events.ValueNullEvent(), new events.ValueNullEvent()])).rejects.toThrow(SACBToCBORBinaryTransformStreamError);
    await expect(run([new events.StartMapEvent(-1)])).rejects.toThrow(SACBToCBORBinaryTransformStreamError);
    await expect(run([new events.StartMapEvent(1), new events.TagEvent(1), new events.EndMapEvent()])).rejects.toThrow(SACBToCBORBinaryTransformStreamError);
    await expect(run([new events.EndMapEvent()])).rejects.toThrow(SACBToCBORBinaryTransformStreamError);
    await expect(run([new events.StartMapEvent(1), new events.ValueStringEvent("k"), new events.EndMapEvent()])).rejects.toThrow(SACBToCBORBinaryTransformStreamError);
    await expect(run([new events.StartMapEvent(2), new events.ValueStringEvent("k"), new events.ValueNullEvent(), new events.EndMapEvent()])).rejects.toThrow(SACBToCBORBinaryTransformStreamError);
    await expect(run([new events.StartMapEvent(1), new events.ValueStringEvent("a"), new events.ValueNullEvent(), new events.ValueStringEvent("b"), new events.ValueNullEvent()])).rejects.toThrow(SACBToCBORBinaryTransformStreamError);
    await expect(run([new events.ValueIntegerEvent(1.5)])).rejects.toThrow(SACBToCBORBinaryTransformStreamError);
    await expect(run([new events.ValueIntegerEvent(1n << 65n)])).rejects.toThrow(SACBToCBORBinaryTransformStreamError);
    await expect(run([new events.ValueSimpleEvent(25)])).rejects.toThrow(SACBToCBORBinaryTransformStreamError);
    await expect(run([new events.StartArrayEvent(1)])).rejects.toThrow(SACBToCBORBinaryTransformStreamError);

    // summarize flushes even without endDocument
    const summarized = await run([new events.ValueIntegerEvent(1)], { summarize: true });
    expect(summarized).toEqual([new Uint8Array([1])]);
    // forceIndefinite
    const indef = await run([new events.StartArrayEvent(1), new events.ValueIntegerEvent(1), new events.EndArrayEvent()], { indefinite: true });
    expect(concatBytes(indef)).toEqual(hexToBytes("9f01ff"));
  });
});

describe("ObjectToSACBTransformStream & SACBToObjectTransformStream", () => {
  it("round-trips rich JS types including Date, BigInt, Uint8Array, Map, Set, ArrayBuffer", async () => {
    const date = new Date("2026-11-30T00:00:00.000Z");
    const fracDate = new Date("2026-11-30T00:00:00.500Z");
    const bigPos = (1n << 80n) + 123n;
    const bigNeg = -(1n << 80n) - 123n;
    const ab = new Uint8Array([9, 8]).buffer;
    const view = new Uint16Array([0x0102]);

    const input = {
      nullVal: null,
      undefVal: undefined,
      boolVal: true,
      intVal: 42,
      negZero: -0,
      floatVal: 3.14,
      bigInt64: 100n,
      bigPos,
      bigNeg,
      str: "hello",
      bytes: new Uint8Array([1, 2, 3]),
      ab,
      view,
      date,
      fracDate,
      set: new Set([1, 2]),
      map: new Map<unknown, unknown>([[1, "a"], ["b", 2]]),
      simple: new CBORSimpleValue(10),
      tagged: new CBORTaggedValue(999, "custom"),
      __proto__: { polluted: true },
    };

    const encoded = await encodeToBytes([input]);
    const [decoded] = await decodeCBOR<Record<string, unknown>>(encoded, {
      object: { preserveUnknownTags: true },
    });

    expect(decoded["nullVal"]).toBeNull();
    expect(decoded["undefVal"]).toBeUndefined();
    expect(decoded["boolVal"]).toBe(true);
    expect(decoded["intVal"]).toBe(42);
    expect(Object.is(decoded["negZero"], -0)).toBe(true);
    expect(decoded["floatVal"]).toBe(3.14);
    expect(decoded["bigInt64"]).toBe(100);
    expect(decoded["bigPos"]).toBe(bigPos);
    expect(decoded["bigNeg"]).toBe(bigNeg);
    expect(decoded["str"]).toBe("hello");
    expect(decoded["bytes"]).toEqual(new Uint8Array([1, 2, 3]));
    expect(decoded["ab"]).toEqual(new Uint8Array([9, 8]));
    expect(decoded["view"]).toEqual(new Uint8Array(view.buffer));
    expect((decoded["date"] as Date).getTime()).toBe(date.getTime());
    expect((decoded["fracDate"] as Date).getTime()).toBe(fracDate.getTime());
    expect(decoded["set"]).toEqual([1, 2]);
    expect((decoded["map"] as Map<unknown, unknown>).get(1)).toBe("a");
    expect(decoded["simple"]).toEqual(new CBORSimpleValue(10));
    expect(decoded["tagged"]).toEqual(new CBORTaggedValue(999, "custom"));
    expect(Object.prototype.hasOwnProperty.call(decoded, "__proto__")).toBe(false);

    // dateFormat: "iso" & ignoreUndefined: true
    const isoEncoded = await encodeToBytes([{ d: date, skip: undefined }], {
      dateFormat: "iso",
      ignoreUndefined: true,
      makeDocument: false,
    });
    const [isoDecoded] = await decodeCBOR<Record<string, unknown>>(isoEncoded);
    expect((isoDecoded["d"] as Date).toISOString()).toBe(date.toISOString());
    expect("skip" in isoDecoded).toBe(false);
  });

  it("handles unSupported policies, circular references, mapMode, and tag decoders", async () => {
    const fn = () => {};
    const sym = Symbol("s");
    await expect(encodeToBytes([fn])).rejects.toThrow(ObjectToSACBTransformStreamError);

    const skipped = await encodeToBytes([{ a: 1, f: fn, s: sym, arr: [1, fn], set: new Set([1, sym]), map: new Map<unknown, unknown>([[1, fn], [2, "ok"]]) }], { unSupported: "skip" });
    const [skipRes] = await decodeCBOR<Record<string, unknown>>(skipped);
    expect(skipRes["a"]).toBe(1);
    expect("f" in skipRes).toBe(false);
    expect(skipRes["arr"]).toEqual([1]);
    expect(skipRes["set"]).toEqual([1]);
    expect((skipRes["map"] as Map<unknown, unknown>).size).toBe(1);

    const asNull = await decodeCBOR(await encodeToBytes([fn], { unSupported: "null" }));
    expect(asNull).toEqual([null]);
    const asUndef = await decodeCBOR(await encodeToBytes([sym], { unSupported: "undefined" }));
    expect(asUndef).toEqual([undefined]);
    const topSkip = await encodeToBytes([fn], { unSupported: "skip", makeDocument: false });
    expect(topSkip).toEqual(new Uint8Array(0));

    // Circular reference
    const circ: Record<string, unknown> = {};
    circ["self"] = circ;
    await expect(encodeToBytes([circ])).rejects.toThrow("Circular reference detected");

    // mapMode: "object" vs "map", tags: false vs custom, non-matching built-in tag payloads
    const [asObj] = await decodeCBOR<Record<string, unknown>>("a10102", { object: { mapMode: "object" } });
    expect(asObj).toEqual({ 1: 2 });
    const [asMap] = await decodeCBOR<Map<unknown, unknown>>("a1616101", { object: { mapMode: "map" } });
    expect(asMap).toBeInstanceOf(Map);
    expect(asMap.get("a")).toBe(1);

    // tags: false and custom tag decoder
    expect(await decodeCBOR("c11a514b67b0", { object: { tags: false } })).toEqual([1363896240]);
    expect(await decodeCBOR("d864626869", { object: { tags: { 100: v => `custom:${String(v)}` } } })).toEqual(["custom:hi"]);
    // Built-in tags with unexpected inner types pass through unchanged
    expect(await decodeCBOR("c001")).toEqual([1]);
    expect(await decodeCBOR("c16161")).toEqual(["a"]);
    expect(await decodeCBOR("c201")).toEqual([1]);
    expect(await decodeCBOR("c301")).toEqual([1]);
    // BigInt tag > MAX_SAFE_INTEGER and uint64 tag <= MAX_SAFE_INTEGER with preserveUnknownTags
    const bigTagBytes = concatBytes([encodeHead(6, 0xffffffffffffffffn), new Uint8Array([0x01])]);
    expect(await decodeCBOR(bigTagBytes, { object: { preserveUnknownTags: true } })).toEqual([new CBORTaggedValue(0xffffffffffffffffn, 1)]);
    expect(await decodeCBOR("db000000000000006401", { object: { preserveUnknownTags: true } })).toEqual([new CBORTaggedValue(100, 1)]);

    // Custom encodeTag hook + tags decoder round-trip
    class CustomBox {
      label: string;
      constructor(label: string) {
        this.label = label;
      }
    }
    const tagEncoded = await encodeToBytes(
      [{ box: new CustomBox("hello"), plain: { x: 1 } }],
      {
        encodeTag: (v) => {
          if (v instanceof CustomBox) return { tag: 500, value: v.label };
          return undefined;
        },
      },
    );
    const [tagDecoded] = await decodeCBOR<{ box: CustomBox, plain: { x: number } }>(tagEncoded, {
      object: {
        tags: {
          500: val => new CustomBox(String(val)),
        },
      },
    });
    expect(tagDecoded.box).toBeInstanceOf(CustomBox);
    expect(tagDecoded.box.label).toBe("hello");
    expect(tagDecoded.plain).toEqual({ x: 1 });
  });

  it("rejects malformed event sequences in SACBToObjectTransformStream", async () => {
    const run = async (evs: unknown[], opts?: ConstructorParameters<typeof SACBToObjectTransformStream>[0]) => {
      const src = new ReadableStream({
        start(c) {
          for (const e of evs) c.enqueue(e);
          c.close();
        },
      });
      return Array.fromAsync(src.pipeThrough(new SACBToObjectTransformStream(opts)));
    };

    await expect(run([new events.StartArrayEvent(), new events.StartDocumentEvent()])).rejects.toThrow(SACBToObjectTransformStreamError);
    await expect(run([new events.StartArrayEvent(), new events.EndDocumentEvent()])).rejects.toThrow(SACBToObjectTransformStreamError);
    await expect(run([new events.ErrorEvent(new Error("e"))])).rejects.toThrow(SACBToObjectTransformStreamError);
    await expect(run([new events.StartArrayEvent(), new events.TagEvent(1), new events.EndArrayEvent()])).rejects.toThrow(SACBToObjectTransformStreamError);
    await expect(run([new events.EndArrayEvent()])).rejects.toThrow(SACBToObjectTransformStreamError);
    await expect(run([new events.StartMapEvent(), new events.TagEvent(1), new events.EndMapEvent()])).rejects.toThrow(SACBToObjectTransformStreamError);
    await expect(run([new events.EndMapEvent()])).rejects.toThrow(SACBToObjectTransformStreamError);
    await expect(run([new events.StartMapEvent(), new events.ValueStringEvent("k"), new events.EndMapEvent()])).rejects.toThrow(SACBToObjectTransformStreamError);
    await expect(run([new events.StartArrayEvent()])).rejects.toThrow(SACBToObjectTransformStreamError);
    await expect(run([new events.ValueIntegerEvent(1), new events.ValueIntegerEvent(2)], { multiple: false })).rejects.toThrow(SACBToObjectTransformStreamError);
  });
});

describe("parseCBORResponse & namespace exports", () => {
  it("validates Content-Type and auto-detects cbor-seq", async () => {
    const single = await encodeToBytes([{ ok: true }]);
    const res = new Response(single, { headers: { "content-type": "application/cbor" } });
    expect(await Array.fromAsync(parseCBORResponse(res))).toEqual([{ ok: true }]);

    const plusCbor = new Response(single, { headers: { "content-type": "application/vnd.example+cbor" } });
    expect(await Array.fromAsync(parseCBORResponse(plusCbor))).toEqual([{ ok: true }]);

    const seqBytes = concatBytes([await encodeToBytes([1]), await encodeToBytes([2])]);
    const seqRes = new Response(seqBytes, { headers: { "content-type": "application/cbor-seq" } });
    expect(await Array.fromAsync(parseCBORResponse(seqRes))).toEqual([1, 2]);

    const badRes = new Response(single, { headers: { "content-type": "application/json" } });
    expect(() => parseCBORResponse(badRes)).toThrow(ResponseStreamError);
    const missingCt = new Response(single);
    expect(() => parseCBORResponse(missingCt)).toThrow(ResponseStreamError);

    expect(streams.CBORBinaryToSACBTransformStream).toBe(CBORBinaryToSACBTransformStream);
  });
});
