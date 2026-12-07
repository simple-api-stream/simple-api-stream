import { describe, expect, it } from "vitest";
import { BinaryToEventParserError } from "./BinaryToEventParser.js";
import { TextToEventWritableStream } from "./TextToEventWritableStream.js";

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

describe("TextToEventWritableStream (urlencoded)", () => {
  it("invokes handler callbacks for parsed string chunks", async () => {
    const log: string[] = [];
    await streamFrom(["a=1&", "b=hello+world"]).pipeTo(
      new TextToEventWritableStream({
        onStartDocument: e => log.push(`start:${e.kind}`),
        onEntry: e => log.push(`entry:${e.key}=${e.value}`),
        onEndDocument: () => log.push("end"),
      }),
    );
    expect(log).toEqual(["start:urlencoded", "entry:a=1", "entry:b=hello world", "end"]);
  });

  it("reports errors during write, close, and abort to onError", async () => {
    const writeErrors: unknown[] = [];
    await expect(
      streamFrom(["a=%ZZ"]).pipeTo(
        new TextToEventWritableStream({ onError: err => writeErrors.push(err) }, { strict: true }),
      ),
    ).rejects.toBeInstanceOf(BinaryToEventParserError);
    expect(writeErrors).toHaveLength(1);

    const closeErrors: unknown[] = [];
    await expect(
      streamFrom(["a=%2"]).pipeTo(
        new TextToEventWritableStream({ onError: err => closeErrors.push(err) }, { strict: true }),
      ),
    ).rejects.toBeInstanceOf(BinaryToEventParserError);
    expect(closeErrors).toHaveLength(1);

    const abortReasons: unknown[] = [];
    const ws = new TextToEventWritableStream({ onError: r => abortReasons.push(r) });
    await ws.abort(new Error("aborted"));
    expect(abortReasons).toHaveLength(1);
  });
});
