import { describe, expect, it } from "vitest";
import { TextToEventTransformStream } from "./TextToEventTransformStream.js";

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

describe("TextToEventTransformStream (urlencoded)", () => {
  it("parses string chunks including split surrogate pairs and leading question mark", async () => {
    // Rocket emoji U+1F680 = \uD83D\uDE80 split across two string chunks
    const events = await Array.fromAsync(
      streamFrom(["?name=Alice+Smith", "", "&emoji=\uD83D", "\uDE80&jp=%E6%97%A5%E6%9C%AC%E8%AA%9E"]).pipeThrough(
        new TextToEventTransformStream({ stripLeadingQuestionMark: true }),
      ),
    );
    expect(events).toEqual([
      { name: "startDocument", kind: "urlencoded" },
      { name: "entry", key: "name", value: "Alice Smith", hasValue: true },
      { name: "entry", key: "emoji", value: "🚀", hasValue: true },
      { name: "entry", key: "jp", value: "日本語", hasValue: true },
      { name: "endDocument" },
    ]);
  });

  it("handles a standalone high surrogate at end of stream and single-char high surrogate chunk", async () => {
    const events = await Array.fromAsync(
      streamFrom(["a=", "\uD83D"]).pipeThrough(new TextToEventTransformStream({ skipDocument: true })),
    );
    expect(events).toEqual([{ name: "entry", key: "a", value: "\uFFFD", hasValue: true }]);
  });
});
