import { describe, expect, it } from "vitest";
import {
  EventToTextTransformStream,
  EventToTextTransformStreamError,
} from "./EventToTextTransformStream.js";
import type { SAUEventInterface } from "./event-interface/index.js";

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

describe("EventToTextTransformStream (urlencoded)", () => {
  it("serializes SAU events into ASCII string chunks", async () => {
    const events: SAUEventInterface[] = [
      { name: "startDocument", kind: "urlencoded" },
      { name: "entry", key: "hello world", value: "日本語" },
      { name: "entry", key: "flag", value: "", hasValue: false },
      { name: "endDocument" },
    ];
    const chunks = await Array.fromAsync(
      streamFrom(events).pipeThrough(new EventToTextTransformStream()),
    );
    expect(chunks).toEqual(["hello+world=%E6%97%A5%E6%9C%AC%E8%AA%9E", "&flag"]);

    const summarized = await Array.fromAsync(
      streamFrom(events).pipeThrough(new EventToTextTransformStream({ spaceAsPlus: false, summarize: true })),
    );
    expect(summarized).toEqual(["hello%20world=%E6%97%A5%E6%9C%AC%E8%AA%9E&flag"]);
  });

  it("wraps invalid event sequence errors in EventToTextTransformStreamError", async () => {
    await expect(
      Array.fromAsync(
        streamFrom<SAUEventInterface>([
          { name: "startDocument", kind: "urlencoded" },
          { name: "startDocument", kind: "urlencoded" },
        ]).pipeThrough(new EventToTextTransformStream()),
      ),
    ).rejects.toBeInstanceOf(EventToTextTransformStreamError);

    await expect(
      Array.fromAsync(
        streamFrom<SAUEventInterface>([{ name: "endDocument" }]).pipeThrough(
          new EventToTextTransformStream(),
        ),
      ),
    ).rejects.toBeInstanceOf(EventToTextTransformStreamError);

    await expect(
      Array.fromAsync(
        streamFrom<SAUEventInterface>([{ name: "startDocument", kind: "urlencoded" }]).pipeThrough(
          new EventToTextTransformStream(),
        ),
      ),
    ).rejects.toBeInstanceOf(EventToTextTransformStreamError);
  });
});
