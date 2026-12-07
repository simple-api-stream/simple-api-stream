import { describe, expect, expectTypeOf, it } from "vitest";
import { BinaryToEventTransformStream } from "./BinaryToEventTransformStream.js";
import { EventToBinaryTransformStream } from "./EventToBinaryTransformStream.js";
import {
  EventToObjectTransformStream,
  EventToObjectTransformStreamError,
  type TarBufferedEntry,
  type TarEntry,
} from "./EventToObjectTransformStream.js";
import { ResolveToEventReadableStream } from "./ResolveToEventReadableStream.js";
import { EndDocumentEvent, StartDocumentEvent } from "./event/index.js";
import type { TarEventInterface } from "./event-interface/index.js";

const dec = new TextDecoder();

function streamFrom<T>(items: Iterable<T>): ReadableStream<T> {
  return new ReadableStream<T>({
    start(controller) {
      for (const item of items) {
        controller.enqueue(item);
      }
      controller.close();
    },
  });
}

describe("EventToObjectTransformStream (tar)", () => {
  it("streams TarEntry objects by default with bytes(), text(), json(), await using, and exact static type", async () => {
    const tarStream = new ResolveToEventReadableStream((r) => {
      r.startDocument();
      r.file("a.txt", "hello");
      r.file("data.json", "{\"ok\":true}");
      r.file("bin.dat", new Uint8Array([9, 8, 7]));
      r.file("skip.txt", "skip me");
      r.endDocument();
    }).pipeThrough(new EventToBinaryTransformStream());

    const entryStream = tarStream
      .pipeThrough(new BinaryToEventTransformStream())
      .pipeThrough(new EventToObjectTransformStream());
    expectTypeOf(entryStream).toEqualTypeOf<ReadableStream<TarEntry>>();

    const collected: Record<string, unknown> = {};
    for await (await using entry of entryStream) {
      if (entry.header.name === "a.txt") {
        collected.a = await entry.text();
      }
      else if (entry.header.name === "data.json") {
        collected.json = await entry.json<{ ok: boolean }>();
      }
      else if (entry.header.name === "bin.dat") {
        collected.bin = [...await entry.bytes()];
      }
      // skip.txt left unread -> disposed automatically
    }
    expect(collected).toEqual({ a: "hello", json: { ok: true }, bin: [9, 8, 7] });
  });

  it("buffers entries in mode: 'buffered' with exact static type", async () => {
    const tarStream = new ResolveToEventReadableStream((r) => {
      r.startDocument();
      r.file("x.txt", "abc");
      r.endDocument();
    }).pipeThrough(new EventToBinaryTransformStream());

    const bufferedStream = tarStream
      .pipeThrough(new BinaryToEventTransformStream())
      .pipeThrough(new EventToObjectTransformStream({ mode: "buffered" }));
    expectTypeOf(bufferedStream).toEqualTypeOf<ReadableStream<TarBufferedEntry>>();

    const entries = await Array.fromAsync(bufferedStream);
    expect(entries).toHaveLength(1);
    expect(entries[0].header.name).toBe("x.txt");
    expect(dec.decode(entries[0].data)).toBe("abc");
  });

  it("errors on invalid document sequences", async () => {
    await expect(
      Array.fromAsync(
        streamFrom<TarEventInterface>([
          new StartDocumentEvent(),
          new StartDocumentEvent(),
        ]).pipeThrough(new EventToObjectTransformStream()),
      ),
    ).rejects.toBeInstanceOf(EventToObjectTransformStreamError);

    await expect(
      Array.fromAsync(
        streamFrom<TarEventInterface>([new EndDocumentEvent()]).pipeThrough(
          new EventToObjectTransformStream(),
        ),
      ),
    ).rejects.toBeInstanceOf(EventToObjectTransformStreamError);

    await expect(
      Array.fromAsync(
        streamFrom<TarEventInterface>([new StartDocumentEvent()]).pipeThrough(
          new EventToObjectTransformStream(),
        ),
      ),
    ).rejects.toBeInstanceOf(EventToObjectTransformStreamError);
  });

  it("handles implicit drain without await using, double dispose, upstream abort, and downstream cancel", async () => {
    // Implicit drain when advancing without `await using` + idempotent double dispose
    const tarStream = new ResolveToEventReadableStream((r) => {
      r.startDocument();
      r.file("first.txt", "one");
      r.file("second.txt", "two");
      r.endDocument();
    }).pipeThrough(new EventToBinaryTransformStream());

    const names: string[] = [];
    for await (const entry of tarStream
      .pipeThrough(new BinaryToEventTransformStream())
      .pipeThrough(new EventToObjectTransformStream())) {
      names.push(entry.header.name);
      if (entry.header.name === "second.txt") {
        await entry[Symbol.asyncDispose]();
        await entry[Symbol.asyncDispose](); // idempotent second call
      }
      // first.txt intentionally not disposed -> next pull() drains it automatically
    }
    expect(names).toEqual(["first.txt", "second.txt"]);

    // Upstream abort propagates to readable
    const failingEvents = new ReadableStream<TarEventInterface>({
      pull(controller) {
        controller.error(new Error("upstream event failure"));
      },
    });
    await expect(
      Array.fromAsync(failingEvents.pipeThrough(new EventToObjectTransformStream())),
    ).rejects.toThrow("upstream event failure");

    // Downstream cancel disposes active entry and rejects pending + subsequent writes
    const ts1 = new EventToObjectTransformStream();
    const tarEvents = new ResolveToEventReadableStream((r) => {
      r.startDocument();
      r.file("a.txt", "alpha");
      r.file("b.txt", "beta");
      r.endDocument();
    });
    const outStream = tarEvents.pipeThrough(ts1);
    const reader1 = outStream.getReader();
    const first = await reader1.read();
    expect(first.done).toBe(false);
    await reader1.cancel(new Error("stop reading"));

    const ts2 = new EventToObjectTransformStream();
    const writer2 = ts2.writable.getWriter();
    const pendingWrite = writer2.write(new StartDocumentEvent());
    await Promise.resolve();
    await ts2.readable.cancel(new Error("cancel pending"));
    await expect(pendingWrite).rejects.toThrow("cancel pending");

    const ts3 = new EventToObjectTransformStream();
    await ts3.readable.cancel(new Error("already cancelled"));
    const writer3 = ts3.writable.getWriter();
    await expect(writer3.write(new EndDocumentEvent())).rejects.toThrow("Stream cancelled");
  });
});
