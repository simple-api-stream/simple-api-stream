import { describe, expect, it } from "vitest";
import { ObjectToEventTransformStream as JSONObjectToEventTransformStream } from "@simple-api-stream/json";
import { EventToTextTransformStream as SSEEventToTextTransformStream } from "../EventToTextTransformStream.js";
import { JSONEventToSSEEventTransformStream } from "./JSONEventToSSEEventTransformStream.js";
import { SSEEventToJSONEventTransformStream } from "./SSEEventToJSONEventTransformStream.js";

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

describe("JSONEventToSSEEventTransformStream", () => {
  it("serializes JSON documents as SSE data payloads in default payload mode", async () => {
    const sseChunks = await Array.fromAsync(
      streamFrom([{ step: 1 }, { step: 2 }])
        .pipeThrough(new JSONObjectToEventTransformStream())
        .pipeThrough(new JSONEventToSSEEventTransformStream({ event: "progress" }))
        .pipeThrough(new SSEEventToTextTransformStream()),
    );
    expect(sseChunks.join("")).toBe(
      "event: progress\ndata: {\"step\":1}\n\nevent: progress\ndata: {\"step\":2}\n\n",
    );

    const noDocEvents = await Array.fromAsync(
      streamFrom([{ ok: true }])
        .pipeThrough(new JSONObjectToEventTransformStream())
        .pipeThrough(new JSONEventToSSEEventTransformStream({ makeDocument: false })),
    );
    expect(noDocEvents).toEqual([{ name: "message", data: "{\"ok\":true}" }]);
  });

  it("reconstructs SSEMessage objects in message mode and round-trips with SSEEventToJSONEventTransformStream", async () => {
    const input = [
      { data: "hello", event: "greet", id: "1", retry: 2000 },
      { data: "bye" },
    ];
    const sseEvents = await Array.fromAsync(
      streamFrom(input)
        .pipeThrough(new JSONObjectToEventTransformStream())
        .pipeThrough(new JSONEventToSSEEventTransformStream({ mode: "message" })),
    );
    expect(sseEvents).toEqual([
      { name: "startDocument", kind: "sse" },
      { name: "message", data: "hello", event: "greet", id: "1", retry: 2000 },
      { name: "message", data: "bye" },
      { name: "endDocument" },
    ]);

    // Round-trip back to JSON events without makeDocument
    const back = await Array.fromAsync(
      streamFrom([{ data: "x" }])
        .pipeThrough(new JSONObjectToEventTransformStream())
        .pipeThrough(new JSONEventToSSEEventTransformStream({ mode: "message", makeDocument: false }))
        .pipeThrough(new SSEEventToJSONEventTransformStream({ mode: "message", makeDocument: false })),
    );
    expect(back).toEqual([
      { name: "startMap" },
      { name: "key", key: "data" },
      { name: "value", type: "string", value: "x" },
      { name: "endMap" },
    ]);
  });

  it("propagates errors in both payload and message modes", async () => {
    await expect(
      Array.fromAsync(
        streamFrom([{ name: "endMap" as const }]).pipeThrough(
          new JSONEventToSSEEventTransformStream(),
        ),
      ),
    ).rejects.toThrow();

    await expect(
      Array.fromAsync(
        streamFrom([{ invalid: 1 }])
          .pipeThrough(new JSONObjectToEventTransformStream())
          .pipeThrough(new JSONEventToSSEEventTransformStream({ mode: "message" })),
      ),
    ).rejects.toThrow(/data/);
  });
});
