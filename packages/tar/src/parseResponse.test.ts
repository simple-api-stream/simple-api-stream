import { describe, expect, expectTypeOf, it } from "vitest";
import { ResponseStreamError } from "@simple-api-stream/core";
import { EventToBinaryTransformStream } from "./EventToBinaryTransformStream.js";
import type { TarBufferedEntry, TarEntry } from "./EventToObjectTransformStream.js";
import { ResolveToEventReadableStream } from "./ResolveToEventReadableStream.js";
import { parseResponse } from "./parseResponse.js";
import { readAllBytes } from "./utils.js";

const dec = new TextDecoder();

async function makeTarBytes(): Promise<Uint8Array<ArrayBuffer>> {
  return readAllBytes(
    new ResolveToEventReadableStream((r) => {
      r.startDocument();
      r.file("hello.txt", "Hello, TAR!");
      r.file("meta.json", "{\"v\":1}");
      r.endDocument();
    }).pipeThrough(new EventToBinaryTransformStream()),
  );
}

async function gzipBytes(raw: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  return readAllBytes(
    new ReadableStream<Uint8Array<ArrayBuffer>>({
      start(c) {
        c.enqueue(raw);
        c.close();
      },
    }).pipeThrough(new CompressionStream("gzip")),
  );
}

describe("parseResponse (tar)", () => {
  it("auto-detects raw .tar and gzipped .tar.gz (even split 1 byte at a time) with exact static return types", async () => {
    const rawTar = await makeTarBytes();
    const tgz = await gzipBytes(rawTar);

    // Raw .tar with default mode: "entry" and gzip: "auto"
    const rawRes = new Response(rawTar, { headers: { "content-type": "application/x-tar" } });
    const entryStream = parseResponse(rawRes);
    expectTypeOf(entryStream).toEqualTypeOf<ReadableStream<TarEntry>>();
    const rawOut: Record<string, string> = {};
    for await (await using entry of entryStream) {
      rawOut[entry.header.name] = await entry.text();
    }
    expect(rawOut).toEqual({ "hello.txt": "Hello, TAR!", "meta.json": "{\"v\":1}" });

    // Gzipped .tar.gz split 1 byte at a time (magic bytes 0x1f + 0x8b in separate chunks) + mode: "buffered"
    const splitGzipBody = new ReadableStream<Uint8Array<ArrayBuffer>>({
      start(c) {
        c.enqueue(new Uint8Array(new ArrayBuffer(0)));
        c.enqueue(tgz.slice(0, 1));
        c.enqueue(tgz.slice(1, 2));
        c.enqueue(tgz.slice(2));
        c.close();
      },
    });
    const tgzRes = new Response(splitGzipBody, { headers: { "content-type": "application/octet-stream" } });
    const bufferedStream = parseResponse(tgzRes, { object: { mode: "buffered" } });
    expectTypeOf(bufferedStream).toEqualTypeOf<ReadableStream<TarBufferedEntry>>();
    const buffered = await Array.fromAsync(bufferedStream);
    expect(buffered.map(e => [e.header.name, dec.decode(e.data)])).toEqual([
      ["hello.txt", "Hello, TAR!"],
      ["meta.json", "{\"v\":1}"],
    ]);

    // Explicit gzip: true and gzip: false
    const forcedGzip = await Array.fromAsync(
      parseResponse(new Response(tgz, { headers: { "content-type": "application/gzip" } }), {
        gzip: true,
        object: { mode: "buffered" },
      }),
    );
    expect(forcedGzip).toHaveLength(2);

    const forcedRaw = await Array.fromAsync(
      parseResponse(new Response(rawTar, { headers: { "content-type": "application/x-tar" } }), {
        gzip: false,
        object: { mode: "buffered" },
      }),
    );
    expect(forcedRaw).toHaveLength(2);

    // Empty response body with gzip: "auto"
    const emptyRes = new Response(new Uint8Array(0), { headers: { "content-type": "application/x-tar" } });
    expect(await Array.fromAsync(parseResponse(emptyRes))).toEqual([]);

    // Cancel mid-stream on a pull-driven multi-chunk response (covers maybeAutoGunzip + replayed cancel)
    let chunkIndex = 0;
    const chunkedRaw = new ReadableStream<Uint8Array<ArrayBuffer>>({
      pull(controller) {
        const start = chunkIndex * 64;
        chunkIndex += 1;
        if (start >= rawTar.byteLength) {
          controller.close();
          return;
        }
        controller.enqueue(rawTar.slice(start, start + 64));
      },
    });
    const cancelAfter = parseResponse(
      new Response(chunkedRaw, { headers: { "content-type": "application/x-tar" } }),
    );
    const reader = cancelAfter.getReader();
    const first = await reader.read();
    expect(first.done).toBe(false);
    await reader.cancel();
  });

  it("validates Content-Type, status, and body", () => {
    const badCt = new Response("", { headers: { "content-type": "text/plain" } });
    expect(() => parseResponse(badCt)).toThrow(ResponseStreamError);

    const badStatus = new Response("", { status: 404, headers: { "content-type": "application/x-tar" } });
    expect(() => parseResponse(badStatus, { checkOk: true })).toThrow(ResponseStreamError);

    const nullBody = { headers: new Headers({ "content-type": "application/x-tar" }), body: null };
    expect(() => parseResponse(nullBody)).toThrow(ResponseStreamError);
  });
});
