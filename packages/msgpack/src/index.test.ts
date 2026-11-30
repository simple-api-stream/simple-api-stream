import { describe, expect, it } from "vitest";
import { ResponseStreamError } from "@simple-api-stream/core";
import {
  MsgPackBinaryToSAMPEventWritableStream,
  MsgPackBinaryToSAMPParser,
  MsgPackBinaryToSAMPParserError,
  MsgPackBinaryToSAMPTransformStream,
  MsgPackExtValue,
  ObjectToSAMPTransformStream,
  ObjectToSAMPTransformStreamError,
  ResolveToSAMPReadableStream,
  SAMPToMsgPackBinaryTransformStream,
  SAMPToMsgPackBinaryTransformStreamError,
  SAMPToObjectTransformStream,
  SAMPToObjectTransformStreamError,
  events,
  parseMsgPackResponse,
  streams,
} from "./index.js";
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

async function decodeMsgPack<T = unknown>(
  hexOrBytes: string | Uint8Array,
  options?: {
    chunkSize?: number
    parser?: ConstructorParameters<typeof MsgPackBinaryToSAMPTransformStream>[0]
    object?: ConstructorParameters<typeof SAMPToObjectTransformStream>[0]
  },
): Promise<T[]> {
  const bytes = typeof hexOrBytes === "string" ? hexToBytes(hexOrBytes) : hexOrBytes;
  const stream = bytesStream(bytes, options?.chunkSize)
    .pipeThrough(new MsgPackBinaryToSAMPTransformStream(options?.parser))
    .pipeThrough(new SAMPToObjectTransformStream<T>(options?.object));
  return Array.fromAsync(stream);
}

async function encodeToBytes(
  values: unknown[],
  objOptions?: ConstructorParameters<typeof ObjectToSAMPTransformStream>[0],
  binOptions?: ConstructorParameters<typeof SAMPToMsgPackBinaryTransformStream>[0],
): Promise<Uint8Array<ArrayBuffer>> {
  const src = new ReadableStream({
    start(controller) {
      for (const v of values) controller.enqueue(v);
      controller.close();
    },
  });
  const chunks = await Array.fromAsync(
    src
      .pipeThrough(new ObjectToSAMPTransformStream(objOptions))
      .pipeThrough(new SAMPToMsgPackBinaryTransformStream(binOptions)),
  );
  return concatBytes(chunks);
}

describe("msgpackCodecUtils", () => {
  it("encodes all integer, string, bytes, array, map, ext, and timestamp size tiers", () => {
    // Integers (number & bigint)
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

    // String tiers (fixstr, str8, str16, str32)
    expect(encodeString("")).toEqual(new Uint8Array([0xa0]));
    expect(encodeString("a".repeat(32))[0]).toBe(0xd9);
    expect(encodeString("a".repeat(256))[0]).toBe(0xda);
    expect(encodeString("a".repeat(65536))[0]).toBe(0xdb);

    // Bytes tiers (bin8 empty & non-empty, bin16, bin32)
    expect(encodeBytes(new Uint8Array(0))).toEqual(new Uint8Array([0xc4, 0]));
    expect(encodeBytes(new Uint8Array(256))[0]).toBe(0xc5);
    expect(encodeBytes(new Uint8Array(65536))[0]).toBe(0xc6);

    // Array & Map headers
    expect(encodeArrayHeader(3)).toEqual(new Uint8Array([0x93]));
    expect(encodeArrayHeader(20)[0]).toBe(0xdc);
    expect(encodeArrayHeader(70000)[0]).toBe(0xdd);
    expect(encodeMapHeader(3)).toEqual(new Uint8Array([0x83]));
    expect(encodeMapHeader(20)[0]).toBe(0xde);
    expect(encodeMapHeader(70000)[0]).toBe(0xdf);

    // Ext tiers (fixext 1/2/4/8/16, ext8 empty & non-empty, ext16, ext32)
    expect(encodeExt(1, new Uint8Array(1))[0]).toBe(0xd4);
    expect(encodeExt(1, new Uint8Array(2))[0]).toBe(0xd5);
    expect(encodeExt(1, new Uint8Array(4))[0]).toBe(0xd6);
    expect(encodeExt(1, new Uint8Array(8))[0]).toBe(0xd7);
    expect(encodeExt(1, new Uint8Array(16))[0]).toBe(0xd8);
    expect(encodeExt(1, new Uint8Array(0))).toEqual(new Uint8Array([0xc7, 0, 1]));
    expect(encodeExt(1, new Uint8Array(3))[0]).toBe(0xc7);
    expect(encodeExt(1, new Uint8Array(300))[0]).toBe(0xc8);
    expect(encodeExt(1, new Uint8Array(70000))[0]).toBe(0xc9);

    // Timestamps (32-bit, 64-bit, 96-bit, invalid length)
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

    expect(concatBytes([])).toEqual(new Uint8Array(0));
    expect(concatBytes([new Uint8Array([1])])).toEqual(new Uint8Array([1]));
  });
});

describe("MsgPackBinaryToSAMPParser & MsgPackBinaryToSAMPTransformStream", () => {
  it("parses all MessagePack format families with 1-byte chunking", async () => {
    // nil, bool
    expect(await decodeMsgPack("c0", { chunkSize: 1 })).toEqual([null]);
    expect(await decodeMsgPack("c2", { chunkSize: 1 })).toEqual([false]);
    expect(await decodeMsgPack("c3", { chunkSize: 1 })).toEqual([true]);

    // ints (pos fixint, neg fixint, uint8/16/32/64, int8/16/32/64)
    expect(await decodeMsgPack("00", { chunkSize: 1 })).toEqual([0]);
    expect(await decodeMsgPack("7f", { chunkSize: 1 })).toEqual([127]);
    expect(await decodeMsgPack("e0", { chunkSize: 1 })).toEqual([-32]);
    expect(await decodeMsgPack("ff", { chunkSize: 1 })).toEqual([-1]);
    expect(await decodeMsgPack("ccff", { chunkSize: 1 })).toEqual([255]);
    expect(await decodeMsgPack("cd03e8", { chunkSize: 1 })).toEqual([1000]);
    expect(await decodeMsgPack("ce000186a0", { chunkSize: 1 })).toEqual([100000]);
    expect(await decodeMsgPack("cf000000000000000a", { chunkSize: 1 })).toEqual([10]);
    expect(await decodeMsgPack("cfffffffffffffffff", { chunkSize: 1 })).toEqual([0xffffffffffffffffn]);
    expect(await decodeMsgPack("d080", { chunkSize: 1 })).toEqual([-128]);
    expect(await decodeMsgPack("d18000", { chunkSize: 1 })).toEqual([-32768]);
    expect(await decodeMsgPack("d280000000", { chunkSize: 1 })).toEqual([-2147483648]);
    expect(await decodeMsgPack("d3fffffffffffffff6", { chunkSize: 1 })).toEqual([-10]);
    expect(await decodeMsgPack("d38000000000000000", { chunkSize: 1 })).toEqual([-0x8000000000000000n]);

    // float 32 & float 64
    expect(await decodeMsgPack("ca3fc00000", { chunkSize: 1 })).toEqual([1.5]);
    expect(await decodeMsgPack("cb3ff199999999999a", { chunkSize: 1 })).toEqual([1.1]);

    // fixstr, str8, str16, str32
    expect(await decodeMsgPack("a0", { chunkSize: 1 })).toEqual([""]);
    expect(await decodeMsgPack("a568656c6c6f", { chunkSize: 1 })).toEqual(["hello"]);
    expect(await decodeMsgPack("d9026869", { chunkSize: 1 })).toEqual(["hi"]);
    expect(await decodeMsgPack("da00026869", { chunkSize: 1 })).toEqual(["hi"]);
    expect(await decodeMsgPack("db000000026869", { chunkSize: 1 })).toEqual(["hi"]);

    // bin8, bin16, bin32
    expect(await decodeMsgPack("c402aabb", { chunkSize: 1 })).toEqual([new Uint8Array([0xaa, 0xbb])]);
    expect(await decodeMsgPack("c50002aabb", { chunkSize: 1 })).toEqual([new Uint8Array([0xaa, 0xbb])]);
    expect(await decodeMsgPack("c600000002aabb", { chunkSize: 1 })).toEqual([new Uint8Array([0xaa, 0xbb])]);

    // fixext 1/2/4/8/16, ext8/16/32
    expect(await decodeMsgPack("d405aa", { chunkSize: 1 })).toEqual([new MsgPackExtValue(5, new Uint8Array([0xaa]))]);
    expect(await decodeMsgPack("d505aabb", { chunkSize: 1 })).toEqual([new MsgPackExtValue(5, new Uint8Array([0xaa, 0xbb]))]);
    expect(await decodeMsgPack("d60501020304", { chunkSize: 1 })).toEqual([new MsgPackExtValue(5, new Uint8Array([1, 2, 3, 4]))]);
    expect(await decodeMsgPack("d7050102030405060708", { chunkSize: 1 })).toEqual([new MsgPackExtValue(5, new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]))]);
    expect(await decodeMsgPack("d8050102030405060708090a0b0c0d0e0f10", { chunkSize: 1 })).toEqual([
      new MsgPackExtValue(5, new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16])),
    ]);
    expect(await decodeMsgPack("c70205aabb", { chunkSize: 1 })).toEqual([new MsgPackExtValue(5, new Uint8Array([0xaa, 0xbb]))]);
    expect(await decodeMsgPack("c8000205aabb", { chunkSize: 1 })).toEqual([new MsgPackExtValue(5, new Uint8Array([0xaa, 0xbb]))]);
    expect(await decodeMsgPack("c90000000205aabb", { chunkSize: 1 })).toEqual([new MsgPackExtValue(5, new Uint8Array([0xaa, 0xbb]))]);

    // fixarray, array16, array32
    expect(await decodeMsgPack("90", { chunkSize: 1 })).toEqual([[]]);
    expect(await decodeMsgPack("920102", { chunkSize: 1 })).toEqual([[1, 2]]);
    expect(await decodeMsgPack("dc000105", { chunkSize: 1 })).toEqual([[5]]);
    expect(await decodeMsgPack("dd0000000105", { chunkSize: 1 })).toEqual([[5]]);

    // fixmap, map16, map32, non-string keys
    expect(await decodeMsgPack("80", { chunkSize: 1 })).toEqual([{}]);
    expect(await decodeMsgPack("81a16101", { chunkSize: 1 })).toEqual([{ a: 1 }]);
    expect(await decodeMsgPack("de0001a16101", { chunkSize: 1 })).toEqual([{ a: 1 }]);
    expect(await decodeMsgPack("df00000001a16101", { chunkSize: 1 })).toEqual([{ a: 1 }]);
    const [m] = await decodeMsgPack<Map<unknown, unknown>>("810102", { chunkSize: 1 });
    expect(m).toBeInstanceOf(Map);
    expect(m.get(1)).toBe(2);
  });

  it("supports multiple messages, skipDocument, status, WritableStream, and error handling", async () => {
    const seq = hexToBytes("010203");
    const ts = new MsgPackBinaryToSAMPTransformStream({ multiple: true });
    const evs = await Array.fromAsync(bytesStream(seq, 1).pipeThrough(ts));
    expect(evs.filter(e => e.name === "startDocument")).toHaveLength(3);
    expect(evs.filter(e => e.name === "endDocument")).toHaveLength(3);
    expect(ts.status).toEqual({ state: "ended", offset: 3, depth: 0, documentCount: 3 });

    expect(await decodeMsgPack(new Uint8Array(0), { parser: { multiple: true } })).toEqual([]);

    const noDoc = await Array.fromAsync(
      bytesStream(hexToBytes("01")).pipeThrough(new MsgPackBinaryToSAMPTransformStream({ skipDocument: true })),
    );
    expect(noDoc.map(e => e.name)).toEqual(["value"]);

    const seen: string[] = [];
    const ws = new MsgPackBinaryToSAMPEventWritableStream({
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

    // Partial chunk compaction: first chunk has complete item + 1st byte of next item
    const partial = await Array.fromAsync(
      new ReadableStream<Uint8Array>({
        start(c) {
          c.enqueue(hexToBytes("01cc"));
          c.enqueue(hexToBytes("ff"));
          c.close();
        },
      })
        .pipeThrough(new MsgPackBinaryToSAMPTransformStream({ multiple: true }))
        .pipeThrough(new SAMPToObjectTransformStream()),
    );
    expect(partial).toEqual([1, 255]);

    // Errors
    const errorCases: [string, string][] = [
      ["", "Empty MessagePack input"],
      ["0102", "Unexpected trailing bytes"],
      ["c1", "0xc1"],
      ["cc", "truncated item"],
      ["9201", "unclosed container"],
      ["a2c328", "Invalid UTF-8"],
    ];
    for (const [hex, msg] of errorCases) {
      await expect(decodeMsgPack(hex)).rejects.toThrow(msg);
    }

    await expect(decodeMsgPack("91919100", { parser: { maxDepth: 2 } })).rejects.toThrow("Maximum MessagePack nesting depth");

    // errorToEvent
    const errEvs = await Array.fromAsync(
      bytesStream(hexToBytes("c1")).pipeThrough(new MsgPackBinaryToSAMPTransformStream({ errorToEvent: true })),
    );
    expect(errEvs.some(e => e.name === "error")).toBe(true);

    // Direct parser throws synchronously and ignores subsequent enqueue/flush
    const p = new MsgPackBinaryToSAMPParser();
    expect(() => p.enqueue(hexToBytes("c1"))).toThrow(MsgPackBinaryToSAMPParserError);
    p.enqueue(hexToBytes("01"));
    p.flush();
    expect(p.status.state).toBe("error");

    // WritableStream error callback
    let caught: unknown;
    const errWs = new MsgPackBinaryToSAMPEventWritableStream({
      onError: (err) => { caught = err; },
    });
    await expect(bytesStream(hexToBytes("c1")).pipeTo(errWs)).rejects.toThrow(MsgPackBinaryToSAMPParserError);
    expect(caught).toBeInstanceOf(MsgPackBinaryToSAMPParserError);
  });
});

describe("ResolveToSAMPReadableStream & SAMPToMsgPackBinaryTransformStream", () => {
  it("builds and serializes all SAMP events (definite & buffered length-omitted containers)", async () => {
    const stream = new ResolveToSAMPReadableStream((r) => {
      r.startDocument();
      r.startMap(); // length omitted -> buffered
      r.valueString("arr");
      r.startArray(); // length omitted -> buffered inside buffered map
      r.valueInteger(42);
      r.valueFloat(1.5, 32);
      r.valueFloat(2.5, 64);
      r.valueBytes(new Uint8Array([1, 2]));
      r.valueBoolean(true);
      r.valueBoolean(false);
      r.valueNull();
      r.valueExt(7, new Uint8Array([9]));
      r.endArray();
      r.valueString("fixed");
      r.startArray(1);
      r.valueString("ok");
      r.endArray();
      r.endMap();
      r.endDocument();
    });

    const chunks = await Array.fromAsync(stream.pipeThrough(new SAMPToMsgPackBinaryTransformStream({ summarize: true })));
    expect(chunks).toHaveLength(1);
    const [decoded] = await decodeMsgPack<Record<string, unknown>>(chunks[0]);
    expect(decoded["fixed"]).toEqual(["ok"]);
    const arr = decoded["arr"] as unknown[];
    expect(arr[0]).toBe(42);
    expect(arr[1]).toBe(1.5);
    expect(arr[2]).toBe(2.5);
    expect(arr[3]).toEqual(new Uint8Array([1, 2]));
    expect(arr[4]).toBe(true);
    expect(arr[5]).toBe(false);
    expect(arr[6]).toBeNull();
    expect(arr[7]).toEqual(new MsgPackExtValue(7, new Uint8Array([9])));

    // Manual close, Symbol.dispose, cancel, async rejection before & after cancel
    const manual = new ResolveToSAMPReadableStream();
    manual.valueNull();
    manual[Symbol.dispose]();
    manual.close();
    expect(await Array.fromAsync(manual)).toHaveLength(1);

    const failing = new ResolveToSAMPReadableStream(() => Promise.reject(new Error("boom")));
    await expect(Array.fromAsync(failing)).rejects.toThrow("boom");

    let rejectDeferred!: (err: Error) => void;
    const cancelledReject = new ResolveToSAMPReadableStream(() => new Promise<void>((_, reject) => {
      rejectDeferred = reject;
    }));
    await cancelledReject.cancel();
    rejectDeferred(new Error("ignored"));
    await Promise.resolve();
  });

  it("validates invalid SAMP event sequences during serialization", async () => {
    const run = async (evs: unknown[], opts?: ConstructorParameters<typeof SAMPToMsgPackBinaryTransformStream>[0]) => {
      const src = new ReadableStream({
        start(c) {
          for (const e of evs) c.enqueue(e);
          c.close();
        },
      });
      return Array.fromAsync(src.pipeThrough(new SAMPToMsgPackBinaryTransformStream(opts)));
    };

    await expect(run([new events.StartArrayEvent(1), new events.StartDocumentEvent()])).rejects.toThrow(SAMPToMsgPackBinaryTransformStreamError);
    await expect(run([new events.StartArrayEvent(1), new events.EndDocumentEvent()])).rejects.toThrow(SAMPToMsgPackBinaryTransformStreamError);
    await expect(run([new events.ErrorEvent(new Error("x"))])).rejects.toThrow(SAMPToMsgPackBinaryTransformStreamError);
    await expect(run([new events.StartArrayEvent(-1)])).rejects.toThrow(SAMPToMsgPackBinaryTransformStreamError);
    await expect(run([new events.EndArrayEvent()])).rejects.toThrow(SAMPToMsgPackBinaryTransformStreamError);
    await expect(run([new events.StartArrayEvent(2), new events.ValueNullEvent(), new events.EndArrayEvent()])).rejects.toThrow(SAMPToMsgPackBinaryTransformStreamError);
    await expect(run([new events.StartArrayEvent(1), new events.ValueNullEvent(), new events.ValueNullEvent()])).rejects.toThrow(SAMPToMsgPackBinaryTransformStreamError);
    await expect(run([new events.StartMapEvent(-1)])).rejects.toThrow(SAMPToMsgPackBinaryTransformStreamError);
    await expect(run([new events.EndMapEvent()])).rejects.toThrow(SAMPToMsgPackBinaryTransformStreamError);
    await expect(run([new events.StartMapEvent(1), new events.ValueStringEvent("k"), new events.EndMapEvent()])).rejects.toThrow(SAMPToMsgPackBinaryTransformStreamError);
    await expect(run([new events.StartMapEvent(2), new events.ValueStringEvent("k"), new events.ValueNullEvent(), new events.EndMapEvent()])).rejects.toThrow(SAMPToMsgPackBinaryTransformStreamError);
    await expect(run([new events.StartMapEvent(1), new events.ValueStringEvent("a"), new events.ValueNullEvent(), new events.ValueStringEvent("b"), new events.ValueNullEvent()])).rejects.toThrow(SAMPToMsgPackBinaryTransformStreamError);
    await expect(run([new events.ValueIntegerEvent(1.5)])).rejects.toThrow(SAMPToMsgPackBinaryTransformStreamError);
    await expect(run([new events.ValueIntegerEvent(1n << 65n)])).rejects.toThrow(SAMPToMsgPackBinaryTransformStreamError);
    await expect(run([new events.ValueExtEvent(200, new Uint8Array(1))])).rejects.toThrow(SAMPToMsgPackBinaryTransformStreamError);
    await expect(run([new events.StartArrayEvent(1)])).rejects.toThrow(SAMPToMsgPackBinaryTransformStreamError);

    // summarize flushes on stream end even without endDocument
    const summarized = await run([new events.ValueIntegerEvent(1)], { summarize: true });
    expect(summarized).toEqual([new Uint8Array([1])]);
  });
});

describe("ObjectToSAMPTransformStream & SAMPToObjectTransformStream", () => {
  it("round-trips rich JS types including Date, BigInt, Uint8Array, ArrayBuffer, Map, Set, Ext", async () => {
    const date = new Date("2026-11-30T00:00:00.500Z");
    const ab = new Uint8Array([9, 8]).buffer;
    const view = new Uint16Array([0x0102]);
    const input = {
      nullVal: null,
      boolVal: true,
      intVal: 42,
      negZero: -0,
      floatVal: 3.14,
      bigVal: 0xffffffffffffffffn,
      str: "hello",
      bytes: new Uint8Array([1, 2, 3]),
      ab,
      view,
      date,
      set: new Set([1, 2]),
      map: new Map<unknown, unknown>([[1, "a"], ["b", 2]]),
      ext: new MsgPackExtValue(10, new Uint8Array([0xfe])),
      skipMe: undefined,
      __proto__: { polluted: true },
    };

    const encoded = await encodeToBytes([input]);
    const [decoded] = await decodeMsgPack<Record<string, unknown>>(encoded);
    expect(decoded["nullVal"]).toBeNull();
    expect(decoded["boolVal"]).toBe(true);
    expect(decoded["intVal"]).toBe(42);
    expect(Object.is(decoded["negZero"], -0)).toBe(true);
    expect(decoded["floatVal"]).toBe(3.14);
    expect(decoded["bigVal"]).toBe(0xffffffffffffffffn);
    expect(decoded["str"]).toBe("hello");
    expect(decoded["bytes"]).toEqual(new Uint8Array([1, 2, 3]));
    expect(decoded["ab"]).toEqual(new Uint8Array([9, 8]));
    expect(decoded["view"]).toEqual(new Uint8Array(view.buffer));
    expect((decoded["date"] as Date).getTime()).toBe(date.getTime());
    expect(decoded["set"]).toEqual([1, 2]);
    expect((decoded["map"] as Map<unknown, unknown>).get(1)).toBe("a");
    expect(decoded["ext"]).toEqual(new MsgPackExtValue(10, new Uint8Array([0xfe])));
    expect("skipMe" in decoded).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(decoded, "__proto__")).toBe(false);

    // makeDocument: false
    const noDoc = await encodeToBytes([42], { makeDocument: false });
    expect(await decodeMsgPack(noDoc)).toEqual([42]);
  });

  it("handles unSupported, bigint range, circular references, mapMode, and extension decoders", async () => {
    const fn = () => {};
    const sym = Symbol("s");
    await expect(encodeToBytes([fn])).rejects.toThrow(ObjectToSAMPTransformStreamError);
    await expect(encodeToBytes([1n << 65n])).rejects.toThrow(ObjectToSAMPTransformStreamError);

    const skipped = await encodeToBytes(
      [{ a: 1, f: fn, s: sym, u: undefined, arr: [1, fn], set: new Set([1, sym]), map: new Map<unknown, unknown>([[1, fn], [2, "ok"]]) }],
      { ignoreUndefined: false, unSupported: "skip" },
    );
    const [skipRes] = await decodeMsgPack<Record<string, unknown>>(skipped);
    expect(skipRes["a"]).toBe(1);
    expect("f" in skipRes).toBe(false);
    expect("u" in skipRes).toBe(false);
    expect(skipRes["arr"]).toEqual([1]);
    expect(skipRes["set"]).toEqual([1]);
    expect((skipRes["map"] as Map<unknown, unknown>).size).toBe(1);

    const asNull = await decodeMsgPack(await encodeToBytes([undefined], { unSupported: "null" }));
    expect(asNull).toEqual([null]);
    const topSkip = await encodeToBytes([fn], { unSupported: "skip", makeDocument: false });
    expect(topSkip).toEqual(new Uint8Array(0));

    const circ: Record<string, unknown> = {};
    circ["self"] = circ;
    await expect(encodeToBytes([circ])).rejects.toThrow("Circular reference detected");

    // mapMode: object & map
    expect(await decodeMsgPack("810102", { object: { mapMode: "object" } })).toEqual([{ 1: 2 }]);
    const [asMap] = await decodeMsgPack<Map<unknown, unknown>>("81a16101", { object: { mapMode: "map" } });
    expect(asMap).toBeInstanceOf(Map);
    expect(asMap.get("a")).toBe(1);

    // extensions: false, custom decoder, invalid timestamp length fallback
    const tsBytes = encodeExt(-1, encodeTimestamp(new Date("2026-11-30T00:00:00.000Z")));
    const [rawExt] = await decodeMsgPack<MsgPackExtValue>(tsBytes, { object: { extensions: false } });
    expect(rawExt).toBeInstanceOf(MsgPackExtValue);
    const [customExt] = await decodeMsgPack<string>("d405aa", {
      object: { extensions: { 5: d => `hex:${d[0].toString(16)}` } },
    });
    expect(customExt).toBe("hex:aa");
    const [badTs] = await decodeMsgPack<MsgPackExtValue>("d5ff0102");
    expect(badTs).toBeInstanceOf(MsgPackExtValue);

    // Custom encodeExt hook + extensions decoder round-trip
    class CustomBox {
      code: number;
      constructor(code: number) {
        this.code = code;
      }
    }
    const extEncoded = await encodeToBytes(
      [{ box: new CustomBox(42), plain: { x: 1 } }],
      {
        encodeExt: (v) => {
          if (v instanceof CustomBox) return { extType: 20, data: new Uint8Array([v.code]) };
          return undefined;
        },
      },
    );
    const [extDecoded] = await decodeMsgPack<{ box: CustomBox, plain: { x: number } }>(extEncoded, {
      object: {
        extensions: {
          20: data => new CustomBox(data[0]),
        },
      },
    });
    expect(extDecoded.box).toBeInstanceOf(CustomBox);
    expect(extDecoded.box.code).toBe(42);
    expect(extDecoded.plain).toEqual({ x: 1 });
  });

  it("rejects malformed event sequences in SAMPToObjectTransformStream", async () => {
    const run = async (evs: unknown[], opts?: ConstructorParameters<typeof SAMPToObjectTransformStream>[0]) => {
      const src = new ReadableStream({
        start(c) {
          for (const e of evs) c.enqueue(e);
          c.close();
        },
      });
      return Array.fromAsync(src.pipeThrough(new SAMPToObjectTransformStream(opts)));
    };

    await expect(run([new events.StartArrayEvent(), new events.StartDocumentEvent()])).rejects.toThrow(SAMPToObjectTransformStreamError);
    await expect(run([new events.StartArrayEvent(), new events.EndDocumentEvent()])).rejects.toThrow(SAMPToObjectTransformStreamError);
    await expect(run([new events.ErrorEvent(new Error("e"))])).rejects.toThrow(SAMPToObjectTransformStreamError);
    await expect(run([new events.EndArrayEvent()])).rejects.toThrow(SAMPToObjectTransformStreamError);
    await expect(run([new events.EndMapEvent()])).rejects.toThrow(SAMPToObjectTransformStreamError);
    await expect(run([new events.StartMapEvent(), new events.ValueStringEvent("k"), new events.EndMapEvent()])).rejects.toThrow(SAMPToObjectTransformStreamError);
    await expect(run([new events.StartArrayEvent()])).rejects.toThrow(SAMPToObjectTransformStreamError);
    await expect(run([new events.ValueIntegerEvent(1), new events.ValueIntegerEvent(2)], { multiple: false })).rejects.toThrow(SAMPToObjectTransformStreamError);
  });
});

describe("parseMsgPackResponse & namespace exports", () => {
  it("validates Content-Type and streams reconstructed values", async () => {
    const payload = await encodeToBytes([{ ok: true }]);
    for (const ct of ["application/msgpack", "application/vnd.msgpack", "application/x-msgpack", "application/vnd.example+msgpack"]) {
      const res = new Response(payload, { headers: { "content-type": ct } });
      expect(await Array.fromAsync(parseMsgPackResponse(res))).toEqual([{ ok: true }]);
    }

    expect(() => parseMsgPackResponse(new Response(payload, { headers: { "content-type": "application/json" } }))).toThrow(ResponseStreamError);
    expect(() => parseMsgPackResponse(new Response(payload))).toThrow(ResponseStreamError);
    expect(streams.MsgPackBinaryToSAMPTransformStream).toBe(MsgPackBinaryToSAMPTransformStream);
  });
});
