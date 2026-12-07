import { describe, expect, it } from "vitest";
import { BinaryToEventParserError } from "./BinaryToEventParser.js";
import { BinaryToEventWritableStream } from "./BinaryToEventWritableStream.js";

const enc = new TextEncoder();

function streamFromBytes(bytes: Uint8Array, chunkSize = bytes.byteLength || 1): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (let i = 0; i < bytes.byteLength; i += chunkSize) {
        controller.enqueue(bytes.subarray(i, i + chunkSize));
      }
      controller.close();
    },
  });
}

describe("BinaryToEventWritableStream", () => {
  it("invokes handler callbacks for parsed events", async () => {
    const log: string[] = [];
    await streamFromBytes(enc.encode("a=1&b=2"), 2).pipeTo(
      new BinaryToEventWritableStream({
        onStartDocument: e => log.push(`start:${e.kind}`),
        onEntry: e => log.push(`entry:${e.key}=${e.value}`),
        onEndDocument: () => log.push("end"),
      }),
    );
    expect(log).toEqual(["start:urlencoded", "entry:a=1", "entry:b=2", "end"]);
  });

  it("reports errors during write, close, and abort to onError", async () => {
    const writeErrors: unknown[] = [];
    await expect(
      streamFromBytes(enc.encode("a=%ZZ")).pipeTo(
        new BinaryToEventWritableStream({ onError: err => writeErrors.push(err) }, { strict: true }),
      ),
    ).rejects.toBeInstanceOf(BinaryToEventParserError);
    expect(writeErrors).toHaveLength(1);

    const closeErrors: unknown[] = [];
    await expect(
      streamFromBytes(enc.encode("a=%2")).pipeTo(
        new BinaryToEventWritableStream({ onError: err => closeErrors.push(err) }, { strict: true }),
      ),
    ).rejects.toBeInstanceOf(BinaryToEventParserError);
    expect(closeErrors).toHaveLength(1);

    const abortReasons: unknown[] = [];
    const ws = new BinaryToEventWritableStream({ onError: r => abortReasons.push(r) });
    await ws.abort(new Error("aborted"));
    expect(abortReasons).toHaveLength(1);
  });
});
