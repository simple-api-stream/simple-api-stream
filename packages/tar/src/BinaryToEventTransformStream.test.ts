import { describe, expect, it } from "vitest";
import { BinaryToEventTransformStream } from "./BinaryToEventTransformStream.js";
import { EventToBinaryTransformStream } from "./EventToBinaryTransformStream.js";
import { ResolveToEventReadableStream } from "./ResolveToEventReadableStream.js";
import { BinaryToEventParserError, TAR_BLOCK_SIZE, encodeTarHeaderBlocks } from "./header.js";
import { readAllBytes } from "./utils.js";

const enc = new TextEncoder();
const dec = new TextDecoder();

function streamFromBytes(bytes: Uint8Array, chunkSize = bytes.byteLength || 1): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      if (bytes.byteLength === 0) {
        controller.close();
        return;
      }
      for (let i = 0; i < bytes.byteLength; i += chunkSize) {
        controller.enqueue(bytes.subarray(i, i + chunkSize));
      }
      controller.close();
    },
  });
}

function makeGnuMetaBlock(typeflag: "L" | "K" | "g", payloadText: string): Uint8Array {
  const payload = enc.encode(payloadText);
  const header = encodeTarHeaderBlocks({
    name: "././@LongLink",
    mode: 0o644,
    uid: 0,
    gid: 0,
    size: payload.byteLength,
    mtime: new Date(0),
    type: typeflag,
    linkname: "",
    uname: "",
    gname: "",
    devmajor: 0,
    devminor: 0,
  });
  const padded = Math.ceil(payload.byteLength / TAR_BLOCK_SIZE) * TAR_BLOCK_SIZE;
  const out = new Uint8Array(TAR_BLOCK_SIZE + padded);
  out.set(header, 0);
  out.set(payload, TAR_BLOCK_SIZE);
  return out;
}

async function buildSampleTar(): Promise<Uint8Array> {
  const chunks = await Array.fromAsync(
    new ResolveToEventReadableStream((r) => {
      r.startDocument();
      r.directory("dir/");
      r.file("dir/hello.txt", "Hello, TAR!");
      r.file("dir/exact512.bin", new Uint8Array(TAR_BLOCK_SIZE).fill(0x41));
      r.file("dir/日本語.txt", "こんにちは世界", { mtime: new Date(1700000000500) });
      r.symlink("dir/link", "hello.txt");
      r.endDocument();
    }).pipeThrough(new EventToBinaryTransformStream()),
  );
  return readAllBytes(new ReadableStream({
    start(c) {
      for (const ch of chunks) c.enqueue(ch);
      c.close();
    },
  }));
}

describe("BinaryToEventTransformStream (tar)", () => {
  it("parses archives chunk-by-chunk with pull-driven bodies and await using auto-drain", async () => {
    const tarBytes = await buildSampleTar();

    // Read all entries with 17-byte chunks, skipping the first file via `await using`
    const results: Array<{ name: string, type: string, text?: string }> = [];
    const stream = streamFromBytes(tarBytes, 17).pipeThrough(new BinaryToEventTransformStream());

    for await (await using event of stream) {
      if (event.name === "entry") {
        if (event.header.name === "dir/hello.txt") {
          // Skip reading body -> await using drains it cleanly
          results.push({ name: event.header.name, type: event.header.type });
        }
        else if (event.header.type === "file") {
          const text = dec.decode(await readAllBytes(event.body));
          results.push({ name: event.header.name, type: event.header.type, text });
        }
        else {
          results.push({ name: event.header.name, type: event.header.type });
        }
      }
    }

    expect(results).toEqual([
      { name: "dir/", type: "directory" },
      { name: "dir/hello.txt", type: "file" },
      { name: "dir/exact512.bin", type: "file", text: "A".repeat(TAR_BLOCK_SIZE) },
      { name: "dir/日本語.txt", type: "file", text: "こんにちは世界" },
      { name: "dir/link", type: "symlink" },
    ]);
  });

  it("handles advancing without explicit dispose, body.cancel(), empty stream, empty chunks, and skipDocument", async () => {
    const tarBytes = await buildSampleTar();

    // Advance without reading or disposing body (pull drains automatically) + cancel one body explicitly
    const names: string[] = [];
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(new Uint8Array(0));
        c.enqueue(tarBytes);
        c.close();
      },
    }).pipeThrough(new BinaryToEventTransformStream({ skipDocument: true }));

    for await (const event of stream) {
      if (event.name === "entry") {
        names.push(event.header.name);
        if (event.header.name === "dir/hello.txt") {
          await event.body.cancel();
        }
      }
    }
    expect(names).toEqual(["dir/", "dir/hello.txt", "dir/exact512.bin", "dir/日本語.txt", "dir/link"]);

    // Empty archive
    const emptyEvents = await Array.fromAsync(
      streamFromBytes(new Uint8Array(0)).pipeThrough(new BinaryToEventTransformStream()),
    );
    expect(emptyEvents.map(e => e.name)).toEqual(["startDocument", "endDocument"]);
  });

  it("supports PAX global headers ('g') and GNU LongName ('L') / LongLink ('K') extensions", async () => {
    const globalPax = makeGnuMetaBlock("g", "16 uname=global\n");
    const longName = makeGnuMetaBlock("L", "very/long/gnu/path/file.txt\0");
    const longLink = makeGnuMetaBlock("K", "very/long/gnu/link/target\0");
    const emptyMeta = makeGnuMetaBlock("g", "");
    const entryHeader = encodeTarHeaderBlocks({
      name: "short",
      mode: 0o777,
      uid: 0,
      gid: 0,
      size: 0,
      mtime: new Date(0),
      type: "symlink",
      linkname: "shortlink",
      uname: "",
      gname: "",
      devmajor: 0,
      devminor: 0,
    });
    const trailer = new Uint8Array(TAR_BLOCK_SIZE * 2);

    const archive = new Uint8Array(
      globalPax.byteLength + emptyMeta.byteLength + longName.byteLength + longLink.byteLength + entryHeader.byteLength + trailer.byteLength,
    );
    let offset = 0;
    for (const part of [globalPax, emptyMeta, longName, longLink, entryHeader, trailer]) {
      archive.set(part, offset);
      offset += part.byteLength;
    }

    const entries = [];
    for await (await using ev of streamFromBytes(archive, 100).pipeThrough(new BinaryToEventTransformStream())) {
      if (ev.name === "entry") {
        entries.push(ev.header);
      }
    }
    expect(entries).toHaveLength(1);
    expect(entries[0].name).toBe("very/long/gnu/path/file.txt");
    expect(entries[0].linkname).toBe("very/long/gnu/link/target");
    expect(entries[0].uname).toBe("global");
  });

  it("enforces limits, reports truncation, and handles abort/cancel", async () => {
    const tarBytes = await buildSampleTar();

    await expect(
      Array.fromAsync(streamFromBytes(tarBytes).pipeThrough(new BinaryToEventTransformStream({ maxEntries: 1 }))),
    ).rejects.toThrow(/maxEntries/);

    await expect(
      Array.fromAsync(streamFromBytes(tarBytes).pipeThrough(new BinaryToEventTransformStream({ maxEntrySize: 5 }))),
    ).rejects.toThrow(/maxEntrySize/);

    await expect(
      Array.fromAsync(streamFromBytes(tarBytes).pipeThrough(new BinaryToEventTransformStream({ maxMetaBytes: 5 }))),
    ).rejects.toThrow(/maxMetaBytes/);

    // Truncated header (< 512 bytes)
    await expect(
      Array.fromAsync(streamFromBytes(tarBytes.subarray(0, 100)).pipeThrough(new BinaryToEventTransformStream())),
    ).rejects.toBeInstanceOf(BinaryToEventParserError);

    // Truncated body while reading
    const singleFile = await readAllBytes(
      new ResolveToEventReadableStream((r) => {
        r.file("a.txt", "0123456789");
      }).pipeThrough(new EventToBinaryTransformStream()),
    );
    await expect(async () => {
      for await (const ev of streamFromBytes(singleFile.subarray(0, TAR_BLOCK_SIZE + 4)).pipeThrough(new BinaryToEventTransformStream())) {
        if (ev.name === "entry") {
          await readAllBytes(ev.body);
        }
      }
    }).rejects.toThrow(/Unexpected end of TAR entry/);

    // Truncated padding while skipping
    await expect(async () => {
      for await (await using ev of streamFromBytes(singleFile.subarray(0, TAR_BLOCK_SIZE + 10)).pipeThrough(new BinaryToEventTransformStream())) {
        if (ev.name === "entry") {
          await readAllBytes(ev.body);
        }
      }
    }).rejects.toThrow(/while skipping/);

    // Upstream abort propagates
    const failingSource = new ReadableStream<Uint8Array>({
      pull(c) {
        c.error(new Error("upstream boom"));
      },
    });
    await expect(
      Array.fromAsync(failingSource.pipeThrough(new BinaryToEventTransformStream())),
    ).rejects.toThrow("upstream boom");

    // Downstream cancel rejects pending write (both default and explicit reasons) and subsequent writes
    const parserPendingDefault = new BinaryToEventTransformStream();
    const pendingWriter1 = parserPendingDefault.writable.getWriter();
    const pendingWrite1 = pendingWriter1.write(new Uint8Array(10));
    await Promise.resolve();
    await parserPendingDefault.readable.cancel();
    await expect(pendingWrite1).rejects.toThrow("Stream cancelled");

    const parserPendingExplicit = new BinaryToEventTransformStream();
    const pendingWriter2 = parserPendingExplicit.writable.getWriter();
    const pendingWrite2 = pendingWriter2.write(new Uint8Array(10));
    await Promise.resolve();
    await parserPendingExplicit.readable.cancel(new Error("explicit stop"));
    await expect(pendingWrite2).rejects.toThrow("explicit stop");

    const parser = new BinaryToEventTransformStream();
    await parser.readable.cancel(new Error("stop"));
    const writer = parser.writable.getWriter();
    await expect(writer.write(new Uint8Array(10))).rejects.toThrow("Stream cancelled");
  });
});
