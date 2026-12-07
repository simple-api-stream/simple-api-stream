import { describe, expect, it } from "vitest";
import {
  ObjectToEventTransformStream,
  ObjectToEventTransformStreamError,
} from "./ObjectToEventTransformStream.js";
import type { SSEMessage } from "./event-interface/index.js";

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

describe("ObjectToEventTransformStream (SSE)", () => {
  it("converts SSEMessage objects into SSE events with optional document framing", async () => {
    const events = await Array.fromAsync(
      streamFrom<SSEMessage>([
        { data: "hello" },
        { data: "world", event: "update", id: "1", retry: 1000 },
      ]).pipeThrough(new ObjectToEventTransformStream()),
    );
    expect(events).toEqual([
      { name: "startDocument", kind: "sse" },
      { name: "message", data: "hello" },
      { name: "message", data: "world", event: "update", id: "1", retry: 1000 },
      { name: "endDocument" },
    ]);

    const noDoc = await Array.fromAsync(
      streamFrom<SSEMessage>([{ data: "only" }]).pipeThrough(
        new ObjectToEventTransformStream({ makeDocument: false }),
      ),
    );
    expect(noDoc).toEqual([{ name: "message", data: "only" }]);

    const empty = await Array.fromAsync(
      streamFrom<SSEMessage>([]).pipeThrough(new ObjectToEventTransformStream()),
    );
    expect(empty).toEqual([
      { name: "startDocument", kind: "sse" },
      { name: "endDocument" },
    ]);
  });

  it("supports custom mapMessage with skip and validates fields", async () => {
    const mapped = await Array.fromAsync(
      streamFrom(["a", "", "b"]).pipeThrough(
        new ObjectToEventTransformStream<string>({
          makeDocument: false,
          mapMessage: (s, { skip }) => (s === "" ? skip : { data: s, event: "chunk" }),
        }),
      ),
    );
    expect(mapped).toEqual([
      { name: "message", data: "a", event: "chunk" },
      { name: "message", data: "b", event: "chunk" },
    ]);

    for (const invalid of [
      null,
      { data: 123 },
      { data: "ok", event: 1 },
      { data: "ok", id: 2 },
      { data: "ok", retry: -1 },
      { data: "ok", retry: 1.5 },
    ]) {
      await expect(
        Array.fromAsync(
          streamFrom([invalid as unknown as SSEMessage]).pipeThrough(new ObjectToEventTransformStream()),
        ),
      ).rejects.toBeInstanceOf(ObjectToEventTransformStreamError);
    }

    await expect(
      Array.fromAsync(
        streamFrom(["x"]).pipeThrough(
          new ObjectToEventTransformStream<string>({
            mapMessage: () => {
              throw new Error("mapper failed");
            },
          }),
        ),
      ),
    ).rejects.toThrow("mapper failed");

    await expect(
      Array.fromAsync(
        streamFrom(["x"]).pipeThrough(
          new ObjectToEventTransformStream<string>({
            mapMessage: () => {
              // eslint-disable-next-line @typescript-eslint/only-throw-error
              throw "mapper string error";
            },
          }),
        ),
      ),
    ).rejects.toThrow("mapper string error");
  });
});
