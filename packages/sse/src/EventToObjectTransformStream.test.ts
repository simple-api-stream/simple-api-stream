import { describe, expect, it } from "vitest";
import {
  EventToObjectTransformStream,
  EventToObjectTransformStreamError,
} from "./EventToObjectTransformStream.js";
import type { SSEEventInterface } from "./event-interface/index.js";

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

describe("EventToObjectTransformStream (SSE)", () => {
  it("converts SSE message events to SSEMessage objects and skips comments", async () => {
    const events: SSEEventInterface[] = [
      { name: "startDocument", kind: "sse" },
      { name: "comment", comment: "heartbeat" },
      { name: "message", data: "hello" },
      { name: "message", data: "world", event: "update", id: "42", retry: 3000 },
      { name: "endDocument" },
    ];
    const messages = await Array.fromAsync(
      streamFrom(events).pipeThrough(new EventToObjectTransformStream()),
    );
    expect(messages).toEqual([
      { data: "hello" },
      { data: "world", event: "update", id: "42", retry: 3000 },
    ]);
  });

  it("supports mapMessage with skip filtering", async () => {
    const events: SSEEventInterface[] = [
      { name: "message", data: "{\"n\":1}" },
      { name: "message", data: "[DONE]" },
      { name: "message", data: "{\"n\":2}" },
    ];
    const parsed = await Array.fromAsync(
      streamFrom(events).pipeThrough(
        new EventToObjectTransformStream<{ n: number }>({
          mapMessage: (msg, { skip }) => (msg.data === "[DONE]" ? skip : JSON.parse(msg.data) as { n: number }),
        }),
      ),
    );
    expect(parsed).toEqual([{ n: 1 }, { n: 2 }]);
  });

  it("errors on invalid document sequences and mapper exceptions", async () => {
    await expect(
      Array.fromAsync(
        streamFrom<SSEEventInterface>([
          { name: "startDocument", kind: "sse" },
          { name: "startDocument", kind: "sse" },
        ]).pipeThrough(new EventToObjectTransformStream()),
      ),
    ).rejects.toBeInstanceOf(EventToObjectTransformStreamError);

    await expect(
      Array.fromAsync(
        streamFrom<SSEEventInterface>([{ name: "endDocument" }]).pipeThrough(
          new EventToObjectTransformStream(),
        ),
      ),
    ).rejects.toBeInstanceOf(EventToObjectTransformStreamError);

    await expect(
      Array.fromAsync(
        streamFrom<SSEEventInterface>([
          { name: "startDocument", kind: "sse" },
        ]).pipeThrough(new EventToObjectTransformStream()),
      ),
    ).rejects.toBeInstanceOf(EventToObjectTransformStreamError);

    await expect(
      Array.fromAsync(
        streamFrom<SSEEventInterface>([{ name: "message", data: "x" }]).pipeThrough(
          new EventToObjectTransformStream({
            mapMessage: () => {
              throw new Error("map error");
            },
          }),
        ),
      ),
    ).rejects.toThrow("map error");

    await expect(
      Array.fromAsync(
        streamFrom<SSEEventInterface>([{ name: "message", data: "x" }]).pipeThrough(
          new EventToObjectTransformStream({
            mapMessage: () => {
              // eslint-disable-next-line @typescript-eslint/only-throw-error
              throw "map string error";
            },
          }),
        ),
      ),
    ).rejects.toThrow("map string error");
  });
});
