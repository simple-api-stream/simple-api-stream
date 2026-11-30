import { describe, expect, it } from "vitest";
import { EventToObjectTransformStream } from "@simple-api-stream/json";
import * as mpEvents from "../event/index.js";
import { ObjectToEventTransformStream } from "../index.js";
import { encodeTimestamp } from "../utils/index.js";
import { MsgPackEventToJSONEventTransformStream, MsgPackEventToJSONEventTransformStreamError } from "./index.js";

describe("MsgPackEventToJSONEventTransformStream", () => {
  it("handles bytesEncoding, nonFiniteNumber, bigintMode, nonStringKey, and extMode", async () => {
    const convert = async (
      sampEvents: unknown[],
      opts?: ConstructorParameters<typeof MsgPackEventToJSONEventTransformStream>[0],
    ) => {
      const src = new ReadableStream({
        start(c) {
          for (const e of sampEvents) c.enqueue(e);
          c.close();
        },
      });
      return Array.fromAsync(
        src
          .pipeThrough(new MsgPackEventToJSONEventTransformStream(opts))
          .pipeThrough(new EventToObjectTransformStream()),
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

    expect(await convert([new mpEvents.ValueFloatEvent(NaN)])).toEqual([null]);
    expect(await convert([new mpEvents.ValueFloatEvent(Infinity)], { nonFiniteNumber: "string" })).toEqual(["Infinity"]);
    await expect(convert([new mpEvents.ValueFloatEvent(NaN)], { nonFiniteNumber: "throw" })).rejects.toThrow(MsgPackEventToJSONEventTransformStreamError);

    expect(await convert([new mpEvents.ValueIntegerEvent(100n)])).toEqual(["100"]);
    expect(await convert([new mpEvents.ValueIntegerEvent(100n)], { bigintMode: "number" })).toEqual([100]);
    await expect(convert([new mpEvents.ValueIntegerEvent(100n)], { bigintMode: "throw" })).rejects.toThrow(MsgPackEventToJSONEventTransformStreamError);

    const date = new Date("2026-11-30T00:00:00.000Z");
    expect(await convert([new mpEvents.ValueExtEvent(-1, encodeTimestamp(date))])).toEqual([date.toISOString()]);
    expect(await convert([new mpEvents.ValueExtEvent(5, new Uint8Array([0xab, 0xcd]))], { bytesEncoding: "hex" })).toEqual([{ extType: 5, data: "abcd" }]);
    expect(await convert([new mpEvents.ValueExtEvent(5, new Uint8Array([0xab, 0xcd]))], { extMode: "bytes", bytesEncoding: "hex" })).toEqual(["abcd"]);
    await expect(convert([new mpEvents.ValueExtEvent(5, new Uint8Array([1]))], { extMode: "throw" })).rejects.toThrow(MsgPackEventToJSONEventTransformStreamError);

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
    await expect(convert(mapEvs, { nonStringKey: "throw" })).rejects.toThrow(MsgPackEventToJSONEventTransformStreamError);

    await expect(convert([
      new mpEvents.StartMapEvent(1),
      new mpEvents.StartArrayEvent(0),
      new mpEvents.EndArrayEvent(),
      new mpEvents.ValueNullEvent(),
      new mpEvents.EndMapEvent(),
    ])).rejects.toThrow(MsgPackEventToJSONEventTransformStreamError);
    await expect(convert([
      new mpEvents.StartMapEvent(1),
      new mpEvents.StartMapEvent(0),
      new mpEvents.EndMapEvent(),
      new mpEvents.ValueNullEvent(),
      new mpEvents.EndMapEvent(),
    ])).rejects.toThrow(MsgPackEventToJSONEventTransformStreamError);

    const rawSaj = await Array.fromAsync(
      new ReadableStream({
        start(c) {
          c.enqueue(new mpEvents.StartDocumentEvent());
          c.enqueue(new mpEvents.ErrorEvent(new Error("bad")));
          c.enqueue(new mpEvents.EndDocumentEvent());
          c.close();
        },
      }).pipeThrough(new MsgPackEventToJSONEventTransformStream({ makeDocument: false })),
    );
    expect(rawSaj.map(e => e.name)).toEqual(["error"]);

    const objRes = await Array.fromAsync(
      new ReadableStream({
        start(c) {
          c.enqueue({ hello: "world", n: [1, 2] });
          c.close();
        },
      })
        .pipeThrough(new ObjectToEventTransformStream())
        .pipeThrough(new MsgPackEventToJSONEventTransformStream())
        .pipeThrough(new EventToObjectTransformStream()),
    );
    expect(objRes).toEqual([{ hello: "world", n: [1, 2] }]);
  });
});
