import { describe, expect, it } from "vitest";
import { EventToObjectTransformStream as JSONEventToObjectTransformStream } from "@simple-api-stream/json";
import { TextToEventTransformStream } from "../TextToEventTransformStream.js";
import { UrlEncodedEventToJSONEventTransformStream } from "./UrlEncodedEventToJSONEventTransformStream.js";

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

describe("UrlEncodedEventToJSONEventTransformStream", () => {
  it("converts urlencoded events into JSON object events in default object mode", async () => {
    const [obj] = await Array.fromAsync(
      streamFrom(["name=Alice+Smith&tag=web&tag=streams"])
        .pipeThrough(new TextToEventTransformStream())
        .pipeThrough(new UrlEncodedEventToJSONEventTransformStream())
        .pipeThrough(new JSONEventToObjectTransformStream()),
    );
    expect(obj).toEqual({ name: "Alice Smith", tag: ["web", "streams"] });

    const noDocEvents = await Array.fromAsync(
      streamFrom(["a=1"])
        .pipeThrough(new TextToEventTransformStream())
        .pipeThrough(new UrlEncodedEventToJSONEventTransformStream({ makeDocument: false, duplicates: "last" })),
    );
    expect(noDocEvents).toEqual([
      { name: "startMap" },
      { name: "key", key: "a" },
      { name: "value", type: "string", value: "1" },
      { name: "endMap" },
    ]);
  });

  it("streams O(1) JSON [key, value] tuple arrays in entries mode", async () => {
    const [entries] = await Array.fromAsync(
      streamFrom(["a=1&a=2&b=hello"])
        .pipeThrough(new TextToEventTransformStream())
        .pipeThrough(new UrlEncodedEventToJSONEventTransformStream({ mode: "entries" }))
        .pipeThrough(new JSONEventToObjectTransformStream()),
    );
    expect(entries).toEqual([["a", "1"], ["a", "2"], ["b", "hello"]]);

    // Document-less input flushes cleanly in entries mode
    const noDocEvents = await Array.fromAsync(
      streamFrom(["k=v"])
        .pipeThrough(new TextToEventTransformStream({ skipDocument: true }))
        .pipeThrough(new UrlEncodedEventToJSONEventTransformStream({ mode: "entries", makeDocument: false })),
    );
    expect(noDocEvents).toEqual([
      { name: "startArray" },
      { name: "startArray" },
      { name: "value", type: "string", value: "k" },
      { name: "value", type: "string", value: "v" },
      { name: "endArray" },
      { name: "endArray" },
    ]);

    // Standalone endDocument in entries mode is ignored cleanly, and object mode propagates invalid sequences
    const strayEnd = await Array.fromAsync(
      streamFrom([{ name: "endDocument" as const }]).pipeThrough(
        new UrlEncodedEventToJSONEventTransformStream({ mode: "entries" }),
      ),
    );
    expect(strayEnd).toEqual([]);

    await expect(
      Array.fromAsync(
        streamFrom([{ name: "endDocument" as const }]).pipeThrough(
          new UrlEncodedEventToJSONEventTransformStream(),
        ),
      ),
    ).rejects.toThrow();
  });
});
