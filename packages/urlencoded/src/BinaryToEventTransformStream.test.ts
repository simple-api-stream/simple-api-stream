import { describe, expect, it } from "vitest";
import { BinaryToEventParser, BinaryToEventParserError } from "./BinaryToEventParser.js";
import { BinaryToEventTransformStream } from "./BinaryToEventTransformStream.js";
import { SAU_ENTRY_EVENT_TYPE, URLENCODED_DOCUMENT_KIND } from "./event/index.js";
import type { SAUEventInterface } from "./event-interface/index.js";

const enc = new TextEncoder();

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

describe("BinaryToEventParser & BinaryToEventTransformStream", () => {
  it("parses basic key=value pairs, empty segments, and edge delimiters", async () => {
    const input = enc.encode("&a=1&&b=2=3&c=&d&=val&=&e=hello+world&f=a%2Bb%20c&");
    const events = await Array.fromAsync(
      streamFromBytes(input).pipeThrough(new BinaryToEventTransformStream()),
    );

    expect(events[0]).toEqual({ name: "startDocument", kind: URLENCODED_DOCUMENT_KIND });
    expect(events[events.length - 1]).toEqual({ name: "endDocument" });

    const entries = events.filter(e => e.name === SAU_ENTRY_EVENT_TYPE);
    expect(entries).toEqual([
      { name: "entry", key: "a", value: "1", hasValue: true },
      { name: "entry", key: "b", value: "2=3", hasValue: true },
      { name: "entry", key: "c", value: "", hasValue: true },
      { name: "entry", key: "d", value: "", hasValue: false },
      { name: "entry", key: "", value: "val", hasValue: true },
      { name: "entry", key: "", value: "", hasValue: true },
      { name: "entry", key: "e", value: "hello world", hasValue: true },
      { name: "entry", key: "f", value: "a+b c", hasValue: true },
    ]);
  });

  it("handles empty stream, empty chunks, and skipDocument", async () => {
    const emptyEvents = await Array.fromAsync(
      streamFromBytes(new Uint8Array(0)).pipeThrough(new BinaryToEventTransformStream()),
    );
    expect(emptyEvents).toEqual([
      { name: "startDocument", kind: "urlencoded" },
      { name: "endDocument" },
    ]);

    const skippedEmpty = await Array.fromAsync(
      streamFromBytes(new Uint8Array(0)).pipeThrough(new BinaryToEventTransformStream({ skipDocument: true })),
    );
    expect(skippedEmpty).toEqual([]);

    const collected: SAUEventInterface[] = [];
    const parser = new BinaryToEventParser(e => collected.push(e), { skipDocument: true });
    parser.write(new Uint8Array(0));
    parser.write(enc.encode("x=1"));
    parser.end();
    expect(collected).toEqual([{ name: "entry", key: "x", value: "1", hasValue: true }]);
  });

  it("handles percent-encoded and raw multi-byte UTF-8 split 1 byte at a time", async () => {
    const text = "jp=%E6%97%A5%e6%9c%ac%E8%AA%9E&emoji=%F0%9F%9A%80&raw=こんにちは&hex=%2a%2F%09";
    const events = await Array.fromAsync(
      streamFromBytes(enc.encode(text), 1).pipeThrough(new BinaryToEventTransformStream()),
    );
    const entries = events.filter(e => e.name === "entry");
    expect(entries).toEqual([
      { name: "entry", key: "jp", value: "日本語", hasValue: true },
      { name: "entry", key: "emoji", value: "🚀", hasValue: true },
      { name: "entry", key: "raw", value: "こんにちは", hasValue: true },
      { name: "entry", key: "hex", value: "*/\t", hasValue: true },
    ]);
  });

  it("supports plusAsSpace: false and stripLeadingQuestionMark: true", async () => {
    const events = await Array.fromAsync(
      streamFromBytes(enc.encode("?a=1+2&b=3%204"), 1).pipeThrough(
        new BinaryToEventTransformStream({ plusAsSpace: false, stripLeadingQuestionMark: true }),
      ),
    );
    expect(events.filter(e => e.name === "entry")).toEqual([
      { name: "entry", key: "a", value: "1+2", hasValue: true },
      { name: "entry", key: "b", value: "3 4", hasValue: true },
    ]);

    const doubleQ = await Array.fromAsync(
      streamFromBytes(enc.encode("??a=1")).pipeThrough(
        new BinaryToEventTransformStream({ stripLeadingQuestionMark: true }),
      ),
    );
    expect(doubleQ.filter(e => e.name === "entry")).toEqual([
      { name: "entry", key: "?a", value: "1", hasValue: true },
    ]);

    const onlyQ = await Array.fromAsync(
      streamFromBytes(enc.encode("?")).pipeThrough(
        new BinaryToEventTransformStream({ stripLeadingQuestionMark: true }),
      ),
    );
    expect(onlyQ.filter(e => e.name === "entry")).toEqual([]);
  });

  it("matches URLSearchParams on malformed percent-encoding in non-strict mode", async () => {
    const raw = "a=%&b=%2&c=%ZZ&d=%2Z&e=%%41&f=%2%41&g=%2+&h%2=1&i=%2";
    const events = await Array.fromAsync(
      streamFromBytes(enc.encode(raw), 1).pipeThrough(new BinaryToEventTransformStream()),
    );
    const parsed: [string, string][] = events
      .filter(e => e.name === "entry")
      .map(e => [e.key, e.value]);
    const expected = [...new URLSearchParams(raw)];
    expect(parsed).toEqual(expected);
  });

  it("throws BinaryToEventParserError on invalid or truncated percent-encoding in strict mode", async () => {
    for (const bad of ["a=%", "a=%2", "a=%ZZ", "a=%2Z", "a=%&b=1", "a%2=1"]) {
      await expect(
        Array.fromAsync(
          streamFromBytes(enc.encode(bad), 1).pipeThrough(new BinaryToEventTransformStream({ strict: true })),
        ),
      ).rejects.toBeInstanceOf(BinaryToEventParserError);
    }
  });

  it("grows internal byte buffers for keys and values larger than initial capacity", async () => {
    const longKey = "k".repeat(200);
    const longVal = "v".repeat(500);
    const events = await Array.fromAsync(
      streamFromBytes(enc.encode(`${longKey}=${longVal}`), 17).pipeThrough(new BinaryToEventTransformStream()),
    );
    expect(events.filter(e => e.name === "entry")).toEqual([
      { name: "entry", key: longKey, value: longVal, hasValue: true },
    ]);
  });

  it("supports custom encoding and fatal TextDecoder errors", async () => {
    // Shift_JIS bytes for "あ" = 0x82 0xA0
    const sjisEvents = await Array.fromAsync(
      streamFromBytes(enc.encode("word=%82%A0")).pipeThrough(
        new BinaryToEventTransformStream({ encoding: "shift_jis" }),
      ),
    );
    expect(sjisEvents.filter(e => e.name === "entry")).toEqual([
      { name: "entry", key: "word", value: "あ", hasValue: true },
    ]);

    await expect(
      Array.fromAsync(
        streamFromBytes(enc.encode("bad=%FF")).pipeThrough(
          new BinaryToEventTransformStream({ decoder: { fatal: true } }),
        ),
      ),
    ).rejects.toBeInstanceOf(BinaryToEventParserError);
  });

  it("enforces maxEntries, maxKeyBytes, and maxValueBytes limits", async () => {
    await expect(
      Array.fromAsync(
        streamFromBytes(enc.encode("a=1&b=2&c=3")).pipeThrough(
          new BinaryToEventTransformStream({ maxEntries: 2 }),
        ),
      ),
    ).rejects.toThrow(/maxEntries/);

    await expect(
      Array.fromAsync(
        streamFromBytes(enc.encode("toolong=1")).pipeThrough(
          new BinaryToEventTransformStream({ maxKeyBytes: 4 }),
        ),
      ),
    ).rejects.toThrow(/maxKeyBytes/);

    await expect(
      Array.fromAsync(
        streamFromBytes(enc.encode("k=toolong")).pipeThrough(
          new BinaryToEventTransformStream({ maxValueBytes: 4 }),
        ),
      ),
    ).rejects.toThrow(/maxValueBytes/);
  });
});
