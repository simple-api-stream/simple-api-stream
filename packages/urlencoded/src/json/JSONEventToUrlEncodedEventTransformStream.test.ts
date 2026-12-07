import { describe, expect, it } from "vitest";
import { ObjectToEventTransformStream as JSONObjectToEventTransformStream } from "@simple-api-stream/json";
import { EventToTextTransformStream } from "../EventToTextTransformStream.js";
import { ObjectToEventTransformStreamError } from "../ObjectToEventTransformStream.js";
import { JSONEventToUrlEncodedEventTransformStream } from "./JSONEventToUrlEncodedEventTransformStream.js";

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

describe("JSONEventToUrlEncodedEventTransformStream", () => {
  it("converts JSON object events into urlencoded events in default object mode", async () => {
    const textChunks = await Array.fromAsync(
      streamFrom([{ name: "Alice Smith", tag: ["web", "streams"] }])
        .pipeThrough(new JSONObjectToEventTransformStream())
        .pipeThrough(new JSONEventToUrlEncodedEventTransformStream())
        .pipeThrough(new EventToTextTransformStream()),
    );
    expect(textChunks.join("")).toBe("name=Alice+Smith&tag=web&tag=streams");
  });

  it("converts JSON [key, value] entry array events in entries mode and rejects non-arrays", async () => {
    const textChunks = await Array.fromAsync(
      streamFrom([[["a", "1"], ["a", "2"], ["b", "hello world"]]])
        .pipeThrough(new JSONObjectToEventTransformStream())
        .pipeThrough(new JSONEventToUrlEncodedEventTransformStream({ mode: "entries" }))
        .pipeThrough(new EventToTextTransformStream()),
    );
    expect(textChunks.join("")).toBe("a=1&a=2&b=hello+world");

    await expect(
      Array.fromAsync(
        streamFrom([{ notAnArray: true }])
          .pipeThrough(new JSONObjectToEventTransformStream())
          .pipeThrough(new JSONEventToUrlEncodedEventTransformStream({ mode: "entries" })),
      ),
    ).rejects.toBeInstanceOf(ObjectToEventTransformStreamError);

    await expect(
      Array.fromAsync(
        streamFrom([[1, 2]])
          .pipeThrough(new JSONObjectToEventTransformStream())
          .pipeThrough(new JSONEventToUrlEncodedEventTransformStream()),
      ),
    ).rejects.toBeInstanceOf(ObjectToEventTransformStreamError);
  });
});
