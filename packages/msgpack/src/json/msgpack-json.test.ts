import { describe, expect, it } from "vitest";
import {
  JSONTextToSAJTransformStream,
  SAJToJSONTextTransformStream,
  SAJToObjectTransformStream,
  events as jsonEvents,
} from "@simple-api-stream/json";
import {
  MsgPackBinaryToSAMPTransformStream,
  ObjectToSAMPTransformStream,
  SAMPToMsgPackBinaryTransformStream,
  events as mpEvents,
} from "../index.js";
import { encodeTimestamp } from "../msgpackCodecUtils.js";
import {
  SAJToSAMPTransformStream,
  SAMPToSAJTransformStream,
  SAMPToSAJTransformStreamError,
} from "./index.js";

describe("@simple-api-stream/msgpack/json", () => {
  it("streams JSON -> SAJ -> SAMP -> MessagePack -> SAMP -> SAJ -> JSON round-trip", async () => {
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
        .pipeThrough(new SAJToSAMPTransformStream())
        .pipeThrough(new SAMPToMsgPackBinaryTransformStream())
        .pipeThrough(new MsgPackBinaryToSAMPTransformStream())
        .pipeThrough(new SAMPToSAJTransformStream())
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

  it("handles JSONC comments, errors, and makeDocument: false in SAJToSAMPTransformStream", async () => {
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
      }).pipeThrough(new SAJToSAMPTransformStream({ makeDocument: false })),
    );
    expect(evs.map(e => e.name)).toEqual(["value", "error"]);
  });

  it("handles bytesEncoding, nonFiniteNumber, bigintMode, nonStringKey, and extMode in SAMPToSAJTransformStream", async () => {
    const convert = async (
      sampEvents: unknown[],
      opts?: ConstructorParameters<typeof SAMPToSAJTransformStream>[0],
    ) => {
      const src = new ReadableStream({
        start(c) {
          for (const e of sampEvents) c.enqueue(e);
          c.close();
        },
      });
      return Array.fromAsync(
        src
          .pipeThrough(new SAMPToSAJTransformStream(opts))
          .pipeThrough(new SAJToObjectTransformStream()),
      );
    };

    const b1 = new Uint8Array([0xfb]);
    const b2 = new Uint8Array([0xfb, 0xff]);
    const b3 = new Uint8Array([0xfb, 0xff, 0xfe]);
    expect(await convert([new mpEvents.ValueBytesEvent(b1)])).toEqual(["-w"]);
    expect(await convert([new mpEvents.ValueBytesEvent(b2)])).toEqual(["-_8"]);
    expect(await convert([new mpEvents.ValueBytesEvent(b3)])).toEqual(["-__-"]);
    expect(await convert([new mpEvents.ValueBytesEvent(b1)], { bytesEncoding: "base64" })).toEqual(["+w=="]);
    expect(await convert([new mpEvents.ValueBytesEvent(b2)], { bytesEncoding: "base64" })).toEqual(["+/8="]);
    expect(await convert([new mpEvents.ValueBytesEvent(b3)], { bytesEncoding: "base64" })).toEqual(["+//+"]);
    expect(await convert([new mpEvents.ValueBytesEvent(b2)], { bytesEncoding: "hex" })).toEqual(["fbff"]);
    expect(await convert([new mpEvents.ValueBytesEvent(b2)], { bytesEncoding: "array" })).toEqual([[251, 255]]);

    // nonFiniteNumber
    expect(await convert([new mpEvents.ValueFloatEvent(NaN)])).toEqual([null]);
    expect(await convert([new mpEvents.ValueFloatEvent(Infinity)], { nonFiniteNumber: "string" })).toEqual(["Infinity"]);
    await expect(convert([new mpEvents.ValueFloatEvent(NaN)], { nonFiniteNumber: "throw" })).rejects.toThrow(SAMPToSAJTransformStreamError);

    // bigintMode
    expect(await convert([new mpEvents.ValueIntegerEvent(100n)])).toEqual(["100"]);
    expect(await convert([new mpEvents.ValueIntegerEvent(100n)], { bigintMode: "number" })).toEqual([100]);
    await expect(convert([new mpEvents.ValueIntegerEvent(100n)], { bigintMode: "throw" })).rejects.toThrow(SAMPToSAJTransformStreamError);

    // extMode: object (timestamp & generic), bytes, throw
    const date = new Date("2026-11-30T00:00:00.000Z");
    expect(await convert([new mpEvents.ValueExtEvent(-1, encodeTimestamp(date))])).toEqual([date.toISOString()]);
    expect(await convert([new mpEvents.ValueExtEvent(5, new Uint8Array([0xab, 0xcd]))], { bytesEncoding: "hex" })).toEqual([{ extType: 5, data: "abcd" }]);
    expect(await convert([new mpEvents.ValueExtEvent(5, new Uint8Array([0xab, 0xcd]))], { extMode: "bytes", bytesEncoding: "hex" })).toEqual(["abcd"]);
    await expect(convert([new mpEvents.ValueExtEvent(5, new Uint8Array([1]))], { extMode: "throw" })).rejects.toThrow(SAMPToSAJTransformStreamError);

    // non-string map keys (integer, bytes, ext, throw)
    const mapEvs = [
      new mpEvents.StartMapEvent(3),
      new mpEvents.ValueIntegerEvent(1),
      new mpEvents.ValueStringEvent("one"),
      new mpEvents.ValueBytesEvent(new Uint8Array([0xab, 0xcd])),
      new mpEvents.ValueStringEvent("bin"),
      new mpEvents.ValueExtEvent(2, new Uint8Array([0x01])),
      new mpEvents.ValueStringEvent("ext"),
      new mpEvents.EndMapEvent(),
    ];
    expect(await convert(mapEvs, { bytesEncoding: "hex" })).toEqual([{ "1": "one", "abcd": "bin", "01": "ext" }]);
    await expect(convert(mapEvs, { nonStringKey: "throw" })).rejects.toThrow(SAMPToSAJTransformStreamError);

    // array / map as map key throws
    await expect(convert([
      new mpEvents.StartMapEvent(1),
      new mpEvents.StartArrayEvent(0),
      new mpEvents.EndArrayEvent(),
      new mpEvents.ValueNullEvent(),
      new mpEvents.EndMapEvent(),
    ])).rejects.toThrow(SAMPToSAJTransformStreamError);
    await expect(convert([
      new mpEvents.StartMapEvent(1),
      new mpEvents.StartMapEvent(0),
      new mpEvents.EndMapEvent(),
      new mpEvents.ValueNullEvent(),
      new mpEvents.EndMapEvent(),
    ])).rejects.toThrow(SAMPToSAJTransformStreamError);

    // makeDocument: false & error forwarding
    const rawSaj = await Array.fromAsync(
      new ReadableStream({
        start(c) {
          c.enqueue(new mpEvents.StartDocumentEvent());
          c.enqueue(new mpEvents.ErrorEvent(new Error("bad")));
          c.enqueue(new mpEvents.EndDocumentEvent());
          c.close();
        },
      }).pipeThrough(new SAMPToSAJTransformStream({ makeDocument: false })),
    );
    expect(rawSaj.map(e => e.name)).toEqual(["error"]);

    // Object -> SAMP -> SAJ -> Object
    const objRes = await Array.fromAsync(
      new ReadableStream({
        start(c) {
          c.enqueue({ hello: "world", n: [1, 2] });
          c.close();
        },
      })
        .pipeThrough(new ObjectToSAMPTransformStream())
        .pipeThrough(new SAMPToSAJTransformStream())
        .pipeThrough(new SAJToObjectTransformStream()),
    );
    expect(objRes).toEqual([{ hello: "world", n: [1, 2] }]);
  });
});
