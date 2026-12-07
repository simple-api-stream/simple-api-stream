import { describe, expect, it } from "vitest";
import {
  ObjectToEventTransformStream,
  ObjectToEventTransformStreamError,
} from "./ObjectToEventTransformStream.js";
import type { TarEntryInput } from "./event-interface/index.js";
import { createByteStream, readAllBytes } from "./utils.js";

const enc = new TextEncoder();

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

describe("ObjectToEventTransformStream (tar)", () => {
  it("converts string, Uint8Array, ReadableStream, and empty entries into TAR events", async () => {
    const inputs: TarEntryInput[] = [
      { name: "dir/" },
      { name: "empty.txt", body: null },
      { name: "str.txt", body: "hello", pax: { comment: "note" } },
      { name: "bin.dat", body: new Uint8Array([1, 2, 3]) },
      { name: "stream.txt", size: 4, body: createByteStream(enc.encode("ABCD")) },
    ];

    const events = await Array.fromAsync(
      streamFrom(inputs).pipeThrough(new ObjectToEventTransformStream()),
    );
    expect(events[0].name).toBe("startDocument");
    expect(events[events.length - 1].name).toBe("endDocument");

    const entries = events.filter(e => e.name === "entry");
    expect(entries.map(e => [e.header.name, e.header.type, e.header.mode, e.header.size])).toEqual([
      ["dir/", "directory", 0o755, 0],
      ["empty.txt", "file", 0o644, 0],
      ["str.txt", "file", 0o644, 5],
      ["bin.dat", "file", 0o644, 3],
      ["stream.txt", "file", 0o644, 4],
    ]);
    expect(entries[2].header.pax).toEqual({ comment: "note" });

    // Exercise default EntryEvent dispose (unlocked vs locked body)
    await entries[0][Symbol.asyncDispose]();
    const lockedReader = entries[3].body.getReader();
    await entries[3][Symbol.asyncDispose]();
    lockedReader.releaseLock();
    const read = await readAllBytes(entries[4].body);
    expect(new TextDecoder().decode(read)).toBe("ABCD");
    await entries[4][Symbol.asyncDispose]();
    await events[0][Symbol.asyncDispose]();
    await events[events.length - 1][Symbol.asyncDispose]();
  });

  it("supports makeDocument: false, empty stream, and rejects invalid inputs", async () => {
    const noDoc = await Array.fromAsync(
      streamFrom<TarEntryInput>([{ name: "a.txt", body: "1" }]).pipeThrough(
        new ObjectToEventTransformStream({ makeDocument: false }),
      ),
    );
    expect(noDoc.map(e => e.name)).toEqual(["entry"]);

    const empty = await Array.fromAsync(
      streamFrom<TarEntryInput>([]).pipeThrough(new ObjectToEventTransformStream()),
    );
    expect(empty.map(e => e.name)).toEqual(["startDocument", "endDocument"]);

    await expect(
      Array.fromAsync(
        streamFrom<TarEntryInput>([{ name: "" }]).pipeThrough(new ObjectToEventTransformStream()),
      ),
    ).rejects.toBeInstanceOf(ObjectToEventTransformStreamError);

    await expect(
      Array.fromAsync(
        streamFrom([
          { name: "bad.bin", body: createByteStream(new Uint8Array([1])) },
        ]).pipeThrough(new ObjectToEventTransformStream()),
      ),
    ).rejects.toThrow(/requires a non-negative integer `size`/);
  });
});
