import { describe, expect, it } from "vitest";
import {
  EventToBinaryTransformStream,
  EventToBinaryTransformStreamError,
} from "./EventToBinaryTransformStream.js";
import type { SAUEventInterface } from "./event-interface/index.js";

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

function concat(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

describe("EventToBinaryTransformStream", () => {
  it("serializes events incrementally according to WHATWG rules", async () => {
    const input: SAUEventInterface[] = [
      { name: "startDocument", kind: "urlencoded" },
      { name: "entry", key: "hello world", value: "a*b-c.d_09AZaz" },
      { name: "entry", key: "jp", value: "日本語" },
      { name: "entry", key: "bare", value: "", hasValue: false },
      { name: "entry", key: "empty", value: "", hasValue: true },
      { name: "endDocument" },
    ];
    const chunks = await Array.fromAsync(
      streamFrom(input).pipeThrough(new EventToBinaryTransformStream()),
    );
    expect(chunks.length).toBe(4);
    expect(dec.decode(concat(chunks))).toBe(
      "hello+world=a*b-c.d_09AZaz&jp=%E6%97%A5%E6%9C%AC%E8%AA%9E&bare&empty=",
    );
  });

  it("supports spaceAsPlus: false, omitEmptyEquals: true, summarize: true, and multiple documents", async () => {
    const input: SAUEventInterface[] = [
      { name: "startDocument", kind: "urlencoded" },
      { name: "entry", key: "a b", value: "c d" },
      { name: "entry", key: "flag", value: "" },
      { name: "endDocument" },
      { name: "startDocument", kind: "urlencoded" },
      { name: "entry", key: "next", value: "1" },
      { name: "endDocument" },
    ];
    const chunks = await Array.fromAsync(
      streamFrom(input).pipeThrough(
        new EventToBinaryTransformStream({
          spaceAsPlus: false,
          omitEmptyEquals: true,
          summarize: true,
        }),
      ),
    );
    expect(chunks.map(c => dec.decode(c))).toEqual([
      "a%20b=c%20d&flag",
      "next=1",
    ]);

    // Document-less summarize flushes at EOF
    const docless = await Array.fromAsync(
      streamFrom<SAUEventInterface>([
        { name: "entry", key: "x", value: "1" },
        { name: "entry", key: "y", value: "2" },
      ]).pipeThrough(new EventToBinaryTransformStream({ summarize: true })),
    );
    expect(docless.map(c => dec.decode(c))).toEqual(["x=1&y=2"]);
  });

  it("errors on invalid document event sequences", async () => {
    await expect(
      Array.fromAsync(
        streamFrom<SAUEventInterface>([
          { name: "startDocument", kind: "urlencoded" },
          { name: "startDocument", kind: "urlencoded" },
        ]).pipeThrough(new EventToBinaryTransformStream()),
      ),
    ).rejects.toBeInstanceOf(EventToBinaryTransformStreamError);

    await expect(
      Array.fromAsync(
        streamFrom<SAUEventInterface>([{ name: "endDocument" }]).pipeThrough(
          new EventToBinaryTransformStream(),
        ),
      ),
    ).rejects.toBeInstanceOf(EventToBinaryTransformStreamError);

    await expect(
      Array.fromAsync(
        streamFrom<SAUEventInterface>([
          { name: "startDocument", kind: "urlencoded" },
          { name: "entry", key: "a", value: "1" },
        ]).pipeThrough(new EventToBinaryTransformStream()),
      ),
    ).rejects.toBeInstanceOf(EventToBinaryTransformStreamError);
  });
});
