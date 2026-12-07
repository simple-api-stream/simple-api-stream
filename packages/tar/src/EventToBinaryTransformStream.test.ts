import { describe, expect, it } from "vitest";
import {
  EventToBinaryTransformStream,
  EventToBinaryTransformStreamError,
} from "./EventToBinaryTransformStream.js";
import { EndDocumentEvent, EntryEvent, StartDocumentEvent } from "./event/index.js";
import type { TarEventInterface, TarHeader } from "./event-interface/index.js";
import { TAR_BLOCK_SIZE } from "./header.js";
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

function makeHeader(name: string, size: number): TarHeader {
  return {
    name,
    mode: 0o644,
    uid: 0,
    gid: 0,
    size,
    mtime: new Date(0),
    type: "file",
    linkname: "",
    uname: "",
    gname: "",
    devmajor: 0,
    devminor: 0,
  };
}

describe("EventToBinaryTransformStream (tar)", () => {
  it("pads payloads to 512-byte boundaries, skips empty chunks, and supports document-less flush", async () => {
    // 512-byte exact body (no extra padding block) + empty chunk skipped
    const exactBody = new ReadableStream<Uint8Array<ArrayBuffer>>({
      start(c) {
        c.enqueue(new Uint8Array(new ArrayBuffer(0)));
        c.enqueue(new Uint8Array(new ArrayBuffer(TAR_BLOCK_SIZE)));
        c.close();
      },
    });
    const ev = new EntryEvent(makeHeader("exact.bin", TAR_BLOCK_SIZE), exactBody);
    const bytes = await readAllBytes(
      streamFrom<TarEventInterface>([ev]).pipeThrough(new EventToBinaryTransformStream()),
    );
    // 512 header + 512 body + 1024 EOF trailer
    expect(bytes.byteLength).toBe(TAR_BLOCK_SIZE * 4);
  });

  it("errors on invalid document framing and body size mismatches", async () => {
    await expect(
      Array.fromAsync(
        streamFrom<TarEventInterface>([
          new StartDocumentEvent(),
          new StartDocumentEvent(),
        ]).pipeThrough(new EventToBinaryTransformStream()),
      ),
    ).rejects.toBeInstanceOf(EventToBinaryTransformStreamError);

    await expect(
      Array.fromAsync(
        streamFrom<TarEventInterface>([new EndDocumentEvent()]).pipeThrough(
          new EventToBinaryTransformStream(),
        ),
      ),
    ).rejects.toBeInstanceOf(EventToBinaryTransformStreamError);

    await expect(
      Array.fromAsync(
        streamFrom<TarEventInterface>([new StartDocumentEvent()]).pipeThrough(
          new EventToBinaryTransformStream(),
        ),
      ),
    ).rejects.toBeInstanceOf(EventToBinaryTransformStreamError);

    // Body exceeds declared size
    await expect(
      Array.fromAsync(
        streamFrom<TarEventInterface>([
          new EntryEvent(makeHeader("over.txt", 2), createByteStream(enc.encode("12345"))),
        ]).pipeThrough(new EventToBinaryTransformStream()),
      ),
    ).rejects.toThrow(/exceeded declared size/);

    // Body shorter than declared size
    await expect(
      Array.fromAsync(
        streamFrom<TarEventInterface>([
          new EntryEvent(makeHeader("under.txt", 10), createByteStream(enc.encode("123"))),
        ]).pipeThrough(new EventToBinaryTransformStream()),
      ),
    ).rejects.toThrow(/does not match declared size/);
  });
});
