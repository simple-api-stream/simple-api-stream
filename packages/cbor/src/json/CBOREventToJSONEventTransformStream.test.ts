import { describe, expect, it } from "vitest";
import { EventToObjectTransformStream } from "@simple-api-stream/json";
import * as cborEvents from "../event/index.js";
import { ObjectToEventTransformStream } from "../index.js";
import { CBOREventToJSONEventTransformStream, CBOREventToJSONEventTransformStreamError } from "./index.js";

describe("CBOREventToJSONEventTransformStream", () => {
  it("handles bytesEncoding, nonFiniteNumber, bigintMode, undefinedMode, nonStringKey, and tags", async () => {
    const convert = async (
      sacbEvents: unknown[],
      opts?: ConstructorParameters<typeof CBOREventToJSONEventTransformStream>[0],
    ) => {
      const src = new ReadableStream({
        start(c) {
          for (const e of sacbEvents) c.enqueue(e);
          c.close();
        },
      });
      return Array.fromAsync(
        src
          .pipeThrough(new CBOREventToJSONEventTransformStream(opts))
          .pipeThrough(new EventToObjectTransformStream()),
      );
    };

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

    expect(await convert([new cborEvents.ValueFloatEvent(NaN)])).toEqual([null]);
    expect(await convert([new cborEvents.ValueFloatEvent(Infinity)], { nonFiniteNumber: "string" })).toEqual(["Infinity"]);
    await expect(convert([new cborEvents.ValueFloatEvent(NaN)], { nonFiniteNumber: "throw" })).rejects.toThrow(CBOREventToJSONEventTransformStreamError);

    expect(await convert([new cborEvents.ValueIntegerEvent(100n)])).toEqual(["100"]);
    expect(await convert([new cborEvents.ValueIntegerEvent(100n)], { bigintMode: "number" })).toEqual([100]);
    await expect(convert([new cborEvents.ValueIntegerEvent(100n)], { bigintMode: "throw" })).rejects.toThrow(CBOREventToJSONEventTransformStreamError);

    expect(await convert([new cborEvents.TagEvent(1), new cborEvents.ValueUndefinedEvent()])).toEqual([null]);
    await expect(convert([new cborEvents.ValueUndefinedEvent()], { undefinedMode: "throw" })).rejects.toThrow(CBOREventToJSONEventTransformStreamError);
    expect(await convert([new cborEvents.ValueSimpleEvent(16)])).toEqual([16]);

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
    await expect(convert(mapEvs, { nonStringKey: "throw" })).rejects.toThrow(CBOREventToJSONEventTransformStreamError);

    await expect(convert([
      new cborEvents.StartMapEvent(1),
      new cborEvents.StartArrayEvent(0),
      new cborEvents.EndArrayEvent(),
      new cborEvents.ValueNullEvent(),
      new cborEvents.EndMapEvent(),
    ])).rejects.toThrow(CBOREventToJSONEventTransformStreamError);
    await expect(convert([
      new cborEvents.StartMapEvent(1),
      new cborEvents.StartMapEvent(0),
      new cborEvents.EndMapEvent(),
      new cborEvents.ValueNullEvent(),
      new cborEvents.EndMapEvent(),
    ])).rejects.toThrow(CBOREventToJSONEventTransformStreamError);

    const rawSaj = await Array.fromAsync(
      new ReadableStream({
        start(c) {
          c.enqueue(new cborEvents.StartDocumentEvent());
          c.enqueue(new cborEvents.ErrorEvent(new Error("bad")));
          c.enqueue(new cborEvents.EndDocumentEvent());
          c.close();
        },
      }).pipeThrough(new CBOREventToJSONEventTransformStream({ makeDocument: false })),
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
        .pipeThrough(new CBOREventToJSONEventTransformStream())
        .pipeThrough(new EventToObjectTransformStream()),
    );
    expect(objRes).toEqual([{ hello: "world", n: [1, 2] }]);
  });
});
