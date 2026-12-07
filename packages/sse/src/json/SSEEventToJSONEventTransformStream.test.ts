import { describe, expect, it } from "vitest";
import { EventToObjectTransformStream as JSONEventToObjectTransformStream } from "@simple-api-stream/json";
import { TextToEventTransformStream as SSETextToEventTransformStream } from "../TextToEventTransformStream.js";
import {
  SSEEventToJSONEventTransformStream,
  SSEEventToJSONEventTransformStreamError,
} from "./SSEEventToJSONEventTransformStream.js";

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

describe("SSEEventToJSONEventTransformStream", () => {
  it("parses JSON payloads from SSE data fields in default payload mode with skipData matchers", async () => {
    const sse = ": comment\n\ndata: {\"delta\":\"Hello\"}\n\ndata: [DONE]\n\ndata: {\"delta\":\" world\"}\n\n";

    // String skipData
    const objs = await Array.fromAsync(
      streamFrom([sse])
        .pipeThrough(new SSETextToEventTransformStream({ comments: true }))
        .pipeThrough(new SSEEventToJSONEventTransformStream({ skipData: "[DONE]" }))
        .pipeThrough(new JSONEventToObjectTransformStream({ multiple: true })),
    );
    expect(objs).toEqual([{ delta: "Hello" }, { delta: " world" }]);

    // RegExp skipData + makeDocument: false
    const eventsNoDoc = await Array.fromAsync(
      streamFrom(["data: 1\n\ndata: [DONE]\n\n"])
        .pipeThrough(new SSETextToEventTransformStream())
        .pipeThrough(new SSEEventToJSONEventTransformStream({ skipData: /^\[DONE\]$/, makeDocument: false })),
    );
    expect(eventsNoDoc).toEqual([{ name: "value", type: "number", value: 1 }]);

    // Function skipData + no skipData
    const fnObjs = await Array.fromAsync(
      streamFrom(["event: ping\ndata: ignore\n\nevent: data\ndata: {\"ok\":true}\n\n"])
        .pipeThrough(new SSETextToEventTransformStream())
        .pipeThrough(new SSEEventToJSONEventTransformStream({ skipData: (_d, ev) => ev.event === "ping" }))
        .pipeThrough(new JSONEventToObjectTransformStream({ multiple: true })),
    );
    expect(fnObjs).toEqual([{ ok: true }]);

    const plainObjs = await Array.fromAsync(
      streamFrom(["data: [1,2]\n\n"])
        .pipeThrough(new SSETextToEventTransformStream())
        .pipeThrough(new SSEEventToJSONEventTransformStream())
        .pipeThrough(new JSONEventToObjectTransformStream()),
    );
    expect(plainObjs).toEqual([[1, 2]]);
  });

  it("emits full SSE message objects in message mode", async () => {
    const sse = "event: update\nid: 7\nretry: 1500\ndata: hi\n\ndata: plain\n\n";
    const objs = await Array.fromAsync(
      streamFrom([sse])
        .pipeThrough(new SSETextToEventTransformStream())
        .pipeThrough(new SSEEventToJSONEventTransformStream({ mode: "message" }))
        .pipeThrough(new JSONEventToObjectTransformStream({ multiple: true })),
    );
    expect(objs).toEqual([
      { data: "hi", event: "update", id: "7", retry: 1500 },
      { data: "plain", id: "7" },
    ]);

    const noDocEvents = await Array.fromAsync(
      streamFrom(["data: x\n\n"])
        .pipeThrough(new SSETextToEventTransformStream())
        .pipeThrough(new SSEEventToJSONEventTransformStream({ mode: "message", makeDocument: false })),
    );
    expect(noDocEvents[0]).toEqual({ name: "startMap" });
    expect(noDocEvents[noDocEvents.length - 1]).toEqual({ name: "endMap" });
  });

  it("throws SSEEventToJSONEventTransformStreamError on malformed JSON payload", async () => {
    await expect(
      Array.fromAsync(
        streamFrom(["data: {not json\n\n"])
          .pipeThrough(new SSETextToEventTransformStream())
          .pipeThrough(new SSEEventToJSONEventTransformStream()),
      ),
    ).rejects.toBeInstanceOf(SSEEventToJSONEventTransformStreamError);
  });
});
