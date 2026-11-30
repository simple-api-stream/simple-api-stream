import { describe, expect, it } from "vitest";
import * as events from "./event/index.js";
import {
  BinaryToEventTransformStream,
  CBORSimpleValue,
  CBORTaggedValue,
  ObjectToEventTransformStream,
  ObjectToEventTransformStreamError,
  EventToBinaryTransformStream,
  EventToObjectTransformStream,
  EventToObjectTransformStreamError,
} from "./index.js";
import { concatBytes, encodeHead } from "./utils/index.js";

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/\s+/g, "");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function decodeCBOR<T = unknown>(
  hexOrBytes: string | Uint8Array,
  objectOptions?: ConstructorParameters<typeof EventToObjectTransformStream>[0],
): Promise<T[]> {
  const bytes = typeof hexOrBytes === "string" ? hexToBytes(hexOrBytes) : hexOrBytes;
  return Array.fromAsync(
    new ReadableStream({
      start(c) {
        c.enqueue(bytes);
        c.close();
      },
    })
      .pipeThrough(new BinaryToEventTransformStream())
      .pipeThrough(new EventToObjectTransformStream<T>(objectOptions)),
  );
}

async function encodeToBytes(
  values: unknown[],
  objOptions?: ConstructorParameters<typeof ObjectToEventTransformStream>[0],
): Promise<Uint8Array<ArrayBuffer>> {
  const chunks = await Array.fromAsync(
    new ReadableStream({
      start(c) {
        for (const v of values) c.enqueue(v);
        c.close();
      },
    })
      .pipeThrough(new ObjectToEventTransformStream(objOptions))
      .pipeThrough(new EventToBinaryTransformStream()),
  );
  return concatBytes(chunks);
}

describe("ObjectToEventTransformStream & EventToObjectTransformStream", () => {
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
    const [decoded] = await decodeCBOR<Record<string, unknown>>(encoded, { preserveUnknownTags: true });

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

    const isoEncoded = await encodeToBytes([{ d: date, skip: undefined }], {
      dateFormat: "iso",
      ignoreUndefined: true,
      makeDocument: false,
    });
    const [isoDecoded] = await decodeCBOR<Record<string, unknown>>(isoEncoded);
    expect((isoDecoded["d"] as Date).toISOString()).toBe(date.toISOString());
    expect("skip" in isoDecoded).toBe(false);
  });

  it("handles unSupported policies, circular references, mapMode, and tag encoders/decoders", async () => {
    const fn = () => {};
    const sym = Symbol("s");
    await expect(encodeToBytes([fn])).rejects.toThrow(ObjectToEventTransformStreamError);

    const skipped = await encodeToBytes(
      [{ a: 1, f: fn, s: sym, arr: [1, fn], set: new Set([1, sym]), map: new Map<unknown, unknown>([[1, fn], [2, "ok"]]) }],
      { unSupported: "skip" },
    );
    const [skipRes] = await decodeCBOR<Record<string, unknown>>(skipped);
    expect(skipRes["a"]).toBe(1);
    expect("f" in skipRes).toBe(false);
    expect(skipRes["arr"]).toEqual([1]);
    expect(skipRes["set"]).toEqual([1]);
    expect((skipRes["map"] as Map<unknown, unknown>).size).toBe(1);

    expect(await decodeCBOR(await encodeToBytes([fn], { unSupported: "null" }))).toEqual([null]);
    expect(await decodeCBOR(await encodeToBytes([sym], { unSupported: "undefined" }))).toEqual([undefined]);
    expect(await encodeToBytes([fn], { unSupported: "skip", makeDocument: false })).toEqual(new Uint8Array(0));

    const circ: Record<string, unknown> = {};
    circ["self"] = circ;
    await expect(encodeToBytes([circ])).rejects.toThrow("Circular reference detected");

    expect(await decodeCBOR("a10102", { mapMode: "object" })).toEqual([{ 1: 2 }]);
    const [asMap] = await decodeCBOR<Map<unknown, unknown>>("a1616101", { mapMode: "map" });
    expect(asMap).toBeInstanceOf(Map);
    expect(asMap.get("a")).toBe(1);

    expect(await decodeCBOR("c11a514b67b0", { tags: false })).toEqual([1363896240]);
    expect(await decodeCBOR("d864626869", { tags: { 100: v => `custom:${String(v)}` } })).toEqual(["custom:hi"]);
    expect(await decodeCBOR("c001")).toEqual([1]);
    expect(await decodeCBOR("c16161")).toEqual(["a"]);
    expect(await decodeCBOR("c201")).toEqual([1]);
    expect(await decodeCBOR("c301")).toEqual([1]);

    const bigTagBytes = concatBytes([encodeHead(6, 0xffffffffffffffffn), new Uint8Array([0x01])]);
    expect(await decodeCBOR(bigTagBytes, { preserveUnknownTags: true })).toEqual([new CBORTaggedValue(0xffffffffffffffffn, 1)]);
    expect(await decodeCBOR(bigTagBytes, {
      tags: new Map<number | bigint, (v: unknown, t: number | bigint) => unknown>([
        [0xffffffffffffffffn, (v, t) => `big:${t.toString()}:${String(v)}`],
      ]),
    })).toEqual(["big:18446744073709551615:1"]);
    expect(await decodeCBOR(bigTagBytes, {
      tags: { "18446744073709551615": v => `strbig:${String(v)}` },
    })).toEqual(["strbig:1"]);
    expect(await decodeCBOR("db000000000000006401", { preserveUnknownTags: true })).toEqual([new CBORTaggedValue(100, 1)]);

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
      tags: { 500: val => new CustomBox(String(val)) },
    });
    expect(tagDecoded.box).toBeInstanceOf(CustomBox);
    expect(tagDecoded.box.label).toBe("hello");
    expect(tagDecoded.plain).toEqual({ x: 1 });
  });

  it("rejects malformed event sequences in EventToObjectTransformStream", async () => {
    const run = async (evs: unknown[], opts?: ConstructorParameters<typeof EventToObjectTransformStream>[0]) => {
      const src = new ReadableStream({
        start(c) {
          for (const e of evs) c.enqueue(e);
          c.close();
        },
      });
      return Array.fromAsync(src.pipeThrough(new EventToObjectTransformStream(opts)));
    };

    await expect(run([new events.StartArrayEvent(), new events.StartDocumentEvent()])).rejects.toThrow(EventToObjectTransformStreamError);
    await expect(run([new events.StartArrayEvent(), new events.EndDocumentEvent()])).rejects.toThrow(EventToObjectTransformStreamError);
    await expect(run([new events.ErrorEvent(new Error("e"))])).rejects.toThrow(EventToObjectTransformStreamError);
    await expect(run([new events.StartArrayEvent(), new events.TagEvent(1), new events.EndArrayEvent()])).rejects.toThrow(EventToObjectTransformStreamError);
    await expect(run([new events.EndArrayEvent()])).rejects.toThrow(EventToObjectTransformStreamError);
    await expect(run([new events.StartMapEvent(), new events.TagEvent(1), new events.EndMapEvent()])).rejects.toThrow(EventToObjectTransformStreamError);
    await expect(run([new events.EndMapEvent()])).rejects.toThrow(EventToObjectTransformStreamError);
    await expect(run([new events.StartMapEvent(), new events.ValueStringEvent("k"), new events.EndMapEvent()])).rejects.toThrow(EventToObjectTransformStreamError);
    await expect(run([new events.StartArrayEvent()])).rejects.toThrow(EventToObjectTransformStreamError);
    await expect(run([new events.ValueIntegerEvent(1), new events.ValueIntegerEvent(2)], { multiple: false })).rejects.toThrow(EventToObjectTransformStreamError);
  });
});
