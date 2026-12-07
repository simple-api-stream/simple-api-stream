import { describe, expect, it } from "vitest";
import {
  BinaryToEventTransformStream,
  EventToBinaryTransformStream,
  EventToObjectTransformStream,
  ObjectToEventTransformStream,
  type UrlEncodedObject,
} from "./index.js";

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

describe("@simple-api-stream/urlencoded round-trip", () => {
  it("round-trips entries, URLSearchParams, and plain objects losslessly", async () => {
    const original = new URLSearchParams([
      ["greeting", "Hello, 世界!"],
      ["special chars", "a&b=c+d%e"],
      ["tags", "web"],
      ["tags", "streams"],
      ["tags", "urlencoded"],
    ]);

    // entries mode (default)
    const roundTrippedEntries = await Array.fromAsync(
      streamFrom(original)
        .pipeThrough(new ObjectToEventTransformStream())
        .pipeThrough(new EventToBinaryTransformStream())
        .pipeThrough(new BinaryToEventTransformStream())
        .pipeThrough(new EventToObjectTransformStream()),
    );
    expect(roundTrippedEntries).toEqual([...original]);

    // urlSearchParams mode
    const [roundTrippedUsp] = await Array.fromAsync(
      streamFrom([original])
        .pipeThrough(new ObjectToEventTransformStream({ mode: "urlSearchParams" }))
        .pipeThrough(new EventToBinaryTransformStream())
        .pipeThrough(new BinaryToEventTransformStream())
        .pipeThrough(new EventToObjectTransformStream({ mode: "urlSearchParams" })),
    );
    expect([...roundTrippedUsp]).toEqual([...original]);

    // object mode
    const plain: UrlEncodedObject = { a: "1", tags: ["web", "streams"] };
    const [roundTrippedObj] = await Array.fromAsync(
      streamFrom([plain])
        .pipeThrough(new ObjectToEventTransformStream({ mode: "object" }))
        .pipeThrough(new EventToBinaryTransformStream())
        .pipeThrough(new BinaryToEventTransformStream())
        .pipeThrough(new EventToObjectTransformStream({ mode: "object" })),
    );
    expect(roundTrippedObj).toEqual(plain);
  });
});
