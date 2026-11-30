import { describe, expect, it } from "vitest";
import * as events from "./event/index.js";
import {
  MsgPackBinaryToSAMPTransformStream,
  MsgPackExtValue,
  ObjectToSAMPTransformStream,
  ObjectToSAMPTransformStreamError,
  SAMPToMsgPackBinaryTransformStream,
  SAMPToObjectTransformStream,
  SAMPToObjectTransformStreamError,
} from "./index.js";
import { concatBytes, encodeExt, encodeTimestamp } from "./utils/index.js";

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const clean = hex.replace(/\s+/g, "");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function decodeMsgPack<T = unknown>(
  hexOrBytes: string | Uint8Array,
  objectOptions?: ConstructorParameters<typeof SAMPToObjectTransformStream>[0],
): Promise<T[]> {
  const bytes = typeof hexOrBytes === "string" ? hexToBytes(hexOrBytes) : hexOrBytes;
  return Array.fromAsync(
    new ReadableStream({
      start(c) {
        c.enqueue(bytes);
        c.close();
      },
    })
      .pipeThrough(new MsgPackBinaryToSAMPTransformStream())
      .pipeThrough(new SAMPToObjectTransformStream<T>(objectOptions)),
  );
}

async function encodeToBytes(
  values: unknown[],
  objOptions?: ConstructorParameters<typeof ObjectToSAMPTransformStream>[0],
): Promise<Uint8Array<ArrayBuffer>> {
  const chunks = await Array.fromAsync(
    new ReadableStream({
      start(c) {
        for (const v of values) c.enqueue(v);
        c.close();
      },
    })
      .pipeThrough(new ObjectToSAMPTransformStream(objOptions))
      .pipeThrough(new SAMPToMsgPackBinaryTransformStream()),
  );
  return concatBytes(chunks);
}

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

    const noDoc = await encodeToBytes([42], { makeDocument: false });
    expect(await decodeMsgPack(noDoc)).toEqual([42]);
  });

  it("handles unSupported, bigint range, circular references, mapMode, and extension encoders/decoders", async () => {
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

    expect(await decodeMsgPack(await encodeToBytes([undefined], { unSupported: "null" }))).toEqual([null]);
    expect(await encodeToBytes([fn], { unSupported: "skip", makeDocument: false })).toEqual(new Uint8Array(0));

    const circ: Record<string, unknown> = {};
    circ["self"] = circ;
    await expect(encodeToBytes([circ])).rejects.toThrow("Circular reference detected");

    expect(await decodeMsgPack("810102", { mapMode: "object" })).toEqual([{ 1: 2 }]);
    const [asMap] = await decodeMsgPack<Map<unknown, unknown>>("81a16101", { mapMode: "map" });
    expect(asMap).toBeInstanceOf(Map);
    expect(asMap.get("a")).toBe(1);

    const tsBytes = encodeExt(-1, encodeTimestamp(new Date("2026-11-30T00:00:00.000Z")));
    const [rawExt] = await decodeMsgPack<MsgPackExtValue>(tsBytes, { extensions: false });
    expect(rawExt).toBeInstanceOf(MsgPackExtValue);
    const [customExt] = await decodeMsgPack<string>("d405aa", {
      extensions: { 5: d => `hex:${d[0].toString(16)}` },
    });
    expect(customExt).toBe("hex:aa");
    const [badTs] = await decodeMsgPack<MsgPackExtValue>("d5ff0102");
    expect(badTs).toBeInstanceOf(MsgPackExtValue);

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
      extensions: { 20: data => new CustomBox(data[0]) },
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
