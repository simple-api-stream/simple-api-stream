import { describe, expect, it } from "vitest";
import * as events from "./event/index.js";
import {
  CBORBinaryToSACBTransformStream,
  CBORSimpleValue,
  CBORTaggedValue,
  ResolveToSACBReadableStream,
  SACBToCBORBinaryTransformStream,
  SACBToCBORBinaryTransformStreamError,
  SACBToObjectTransformStream,
} from "./index.js";
import { concatBytes } from "./utils/index.js";

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/\s+/g, "");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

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

    const decoded = await Array.fromAsync(
      new ReadableStream({
        start(c) {
          c.enqueue(chunks[0]);
          c.close();
        },
      })
        .pipeThrough(new CBORBinaryToSACBTransformStream())
        .pipeThrough(new SACBToObjectTransformStream<Record<string, unknown>>({ preserveUnknownTags: true })),
    );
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

    const manual = new ResolveToSACBReadableStream();
    manual.valueNull();
    manual[Symbol.dispose]();
    manual.close();
    expect(await Array.fromAsync(manual)).toHaveLength(1);

    const cancelled = new ResolveToSACBReadableStream();
    await cancelled.cancel();
    cancelled.close();

    const failing = new ResolveToSACBReadableStream(() => Promise.reject(new Error("boom")));
    await expect(Array.fromAsync(failing)).rejects.toThrow("boom");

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

    const summarized = await run([new events.ValueIntegerEvent(1)], { summarize: true });
    expect(summarized).toEqual([new Uint8Array([1])]);
    const indef = await run([new events.StartArrayEvent(1), new events.ValueIntegerEvent(1), new events.EndArrayEvent()], { indefinite: true });
    expect(concatBytes(indef)).toEqual(hexToBytes("9f01ff"));
  });
});
