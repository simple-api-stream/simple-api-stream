import { describe, expect, it } from "vitest";
import {
  JSONTextToSAJTransformStream,
  SAJToJSONTextTransformStream,
  SAJToObjectTransformStream,
  events as jsonEvents,
} from "@simple-api-stream/json";
import {
  CBORBinaryToSACBTransformStream,
  ObjectToSACBTransformStream,
  SACBToCBORBinaryTransformStream,
  SACBToObjectTransformStream,
  events as cborEvents,
} from "../index.js";
import {
  SACBToSAJTransformStream,
  SACBToSAJTransformStreamError,
  SAJToSACBTransformStream,
} from "./index.js";

describe("@simple-api-stream/cbor/json", () => {
  it("streams JSON -> SAJ -> SACB -> CBOR -> SACB -> SAJ -> JSON round-trip", async () => {
    const jsonText = `{"a":1,"b":2.5,"c":-0,"d":"hello","e":[true,false,null]}`;
    const src = new ReadableStream({
      start(c) {
        c.enqueue(jsonText);
        c.close();
      },
    });

    const out = await Array.fromAsync(
      src
        .pipeThrough(new JSONTextToSAJTransformStream())
        .pipeThrough(new SAJToSACBTransformStream())
        .pipeThrough(new SACBToCBORBinaryTransformStream())
        .pipeThrough(new CBORBinaryToSACBTransformStream())
        .pipeThrough(new SACBToSAJTransformStream())
        .pipeThrough(new SAJToJSONTextTransformStream()),
    );

    expect(JSON.parse(out.join(""))).toEqual({
      a: 1,
      b: 2.5,
      c: 0,
      d: "hello",
      e: [true, false, null],
    });
  });

  it("handles JSONC comments, errors, and makeDocument: false in SAJToSACBTransformStream", async () => {
    const evs = await Array.fromAsync(
      new ReadableStream({
        start(c) {
          c.enqueue(new jsonEvents.StartDocumentEvent());
          c.enqueue(new jsonEvents.CommentEvent("ignored"));
          c.enqueue(new jsonEvents.ValueNumberEvent("number", 10));
          c.enqueue(new jsonEvents.ErrorEvent(new Error("err")));
          c.enqueue(new jsonEvents.EndDocumentEvent());
          c.close();
        },
      }).pipeThrough(new SAJToSACBTransformStream({ makeDocument: false })),
    );
    expect(evs.map(e => e.name)).toEqual(["value", "error"]);
  });

  it("handles bytesEncoding, nonFiniteNumber, bigintMode, undefinedMode, nonStringKey, and tags in SACBToSAJTransformStream", async () => {
    const convert = async (
      sacbEvents: unknown[],
      opts?: ConstructorParameters<typeof SACBToSAJTransformStream>[0],
    ) => {
      const src = new ReadableStream({
        start(c) {
          for (const e of sacbEvents) c.enqueue(e);
          c.close();
        },
      });
      return Array.fromAsync(
        src
          .pipeThrough(new SACBToSAJTransformStream(opts))
          .pipeThrough(new SAJToObjectTransformStream()),
      );
    };

    // bytesEncoding: base64url (default), base64, hex, array (covering rem 0, 1, 2)
    const b1 = new Uint8Array([0xfb]);
    const b2 = new Uint8Array([0xfb, 0xff]);
    const b3 = new Uint8Array([0xfb, 0xff, 0xfe]);
    expect(await convert([new cborEvents.ValueBytesEvent(b1)])).toEqual(["-w"]);
    expect(await convert([new cborEvents.ValueBytesEvent(b2)])).toEqual(["-_8"]);
    expect(await convert([new cborEvents.ValueBytesEvent(b3)])).toEqual(["-__-"]);
    expect(await convert([new cborEvents.ValueBytesEvent(b1)], { bytesEncoding: "base64" })).toEqual(["+w=="]);
    expect(await convert([new cborEvents.ValueBytesEvent(b2)], { bytesEncoding: "base64" })).toEqual(["+/8="]);
    expect(await convert([new cborEvents.ValueBytesEvent(b3)], { bytesEncoding: "base64" })).toEqual(["+//+"]);
    expect(await convert([new cborEvents.ValueBytesEvent(b2)], { bytesEncoding: "hex" })).toEqual(["fbff"]);
    expect(await convert([new cborEvents.ValueBytesEvent(b2)], { bytesEncoding: "array" })).toEqual([[251, 255]]);

    // nonFiniteNumber: null / string / throw
    expect(await convert([new cborEvents.ValueFloatEvent(NaN)])).toEqual([null]);
    expect(await convert([new cborEvents.ValueFloatEvent(Infinity)], { nonFiniteNumber: "string" })).toEqual(["Infinity"]);
    await expect(convert([new cborEvents.ValueFloatEvent(NaN)], { nonFiniteNumber: "throw" })).rejects.toThrow(SACBToSAJTransformStreamError);

    // bigintMode: string / number / throw
    expect(await convert([new cborEvents.ValueIntegerEvent(100n)])).toEqual(["100"]);
    expect(await convert([new cborEvents.ValueIntegerEvent(100n)], { bigintMode: "number" })).toEqual([100]);
    await expect(convert([new cborEvents.ValueIntegerEvent(100n)], { bigintMode: "throw" })).rejects.toThrow(SACBToSAJTransformStreamError);

    // undefinedMode: null / throw & simple value & tags
    expect(await convert([new cborEvents.TagEvent(1), new cborEvents.ValueUndefinedEvent()])).toEqual([null]);
    await expect(convert([new cborEvents.ValueUndefinedEvent()], { undefinedMode: "throw" })).rejects.toThrow(SACBToSAJTransformStreamError);
    expect(await convert([new cborEvents.ValueSimpleEvent(16)])).toEqual([16]);

    // non-string map keys (integer, bytes with hex & base64, throw)
    const mapEvs = [
      new cborEvents.StartMapEvent(2),
      new cborEvents.ValueIntegerEvent(1),
      new cborEvents.ValueStringEvent("one"),
      new cborEvents.ValueBytesEvent(new Uint8Array([0xab, 0xcd])),
      new cborEvents.ValueStringEvent("bin"),
      new cborEvents.EndMapEvent(),
    ];
    expect(await convert(mapEvs, { bytesEncoding: "hex" })).toEqual([{ 1: "one", abcd: "bin" }]);
    expect(await convert(mapEvs, { bytesEncoding: "base64" })).toEqual([{ "1": "one", "q80=": "bin" }]);
    await expect(convert(mapEvs, { nonStringKey: "throw" })).rejects.toThrow(SACBToSAJTransformStreamError);

    // array / map as map key throws
    await expect(convert([
      new cborEvents.StartMapEvent(1),
      new cborEvents.StartArrayEvent(0),
      new cborEvents.EndArrayEvent(),
      new cborEvents.ValueNullEvent(),
      new cborEvents.EndMapEvent(),
    ])).rejects.toThrow(SACBToSAJTransformStreamError);
    await expect(convert([
      new cborEvents.StartMapEvent(1),
      new cborEvents.StartMapEvent(0),
      new cborEvents.EndMapEvent(),
      new cborEvents.ValueNullEvent(),
      new cborEvents.EndMapEvent(),
    ])).rejects.toThrow(SACBToSAJTransformStreamError);

    // makeDocument: false & error forwarding
    const rawSaj = await Array.fromAsync(
      new ReadableStream({
        start(c) {
          c.enqueue(new cborEvents.StartDocumentEvent());
          c.enqueue(new cborEvents.ErrorEvent(new Error("bad")));
          c.enqueue(new cborEvents.EndDocumentEvent());
          c.close();
        },
      }).pipeThrough(new SACBToSAJTransformStream({ makeDocument: false })),
    );
    expect(rawSaj.map(e => e.name)).toEqual(["error"]);

    // Object -> SACB -> SAJ -> Object
    const objRes = await Array.fromAsync(
      new ReadableStream({
        start(c) {
          c.enqueue({ hello: "world", n: [1, 2] });
          c.close();
        },
      })
        .pipeThrough(new ObjectToSACBTransformStream())
        .pipeThrough(new SACBToSAJTransformStream())
        .pipeThrough(new SAJToObjectTransformStream()),
    );
    expect(objRes).toEqual([{ hello: "world", n: [1, 2] }]);
    expect(SACBToObjectTransformStream).toBeDefined();
  });
});
