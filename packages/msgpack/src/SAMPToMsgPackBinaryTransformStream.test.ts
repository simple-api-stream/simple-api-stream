import { describe, expect, it } from "vitest";
import * as events from "./event/index.js";
import {
  MsgPackBinaryToSAMPTransformStream,
  MsgPackExtValue,
  ResolveToSAMPReadableStream,
  SAMPToMsgPackBinaryTransformStream,
  SAMPToMsgPackBinaryTransformStreamError,
  SAMPToObjectTransformStream,
} from "./index.js";

describe("ResolveToSAMPReadableStream & SAMPToMsgPackBinaryTransformStream", () => {
  it("builds and serializes all SAMP events (definite & buffered length-omitted containers)", async () => {
    const stream = new ResolveToSAMPReadableStream((r) => {
      r.startDocument();
      r.startMap();
      r.valueString("arr");
      r.startArray();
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
    const [decoded] = await Array.fromAsync(
      new ReadableStream({
        start(c) {
          c.enqueue(chunks[0]);
          c.close();
        },
      })
        .pipeThrough(new MsgPackBinaryToSAMPTransformStream())
        .pipeThrough(new SAMPToObjectTransformStream<Record<string, unknown>>()),
    );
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

    const summarized = await run([new events.ValueIntegerEvent(1)], { summarize: true });
    expect(summarized).toEqual([new Uint8Array([1])]);
  });
});
