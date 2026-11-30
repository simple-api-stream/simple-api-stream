import { EventToTextTransformStream } from "@simple-api-stream/json";
import { describe, expect, it } from "vitest";
import { TextToEventTransformStream } from "../index.js";
import { YAMLEventToJSONEventTransformStream, YAMLEventToJSONEventTransformStreamError } from "./index.js";

function from<T>(items: Iterable<T>): ReadableStream<T> {
  return new ReadableStream<T>({
    start(controller) {
      for (const item of items) controller.enqueue(item);
      controller.close();
    },
  });
}

describe("YAMLEventToJSONEventTransformStream", () => {
  it("converts YAML (including anchors and special floats) to JSON text", async () => {
    const yaml = [
      "base: &b",
      "  ok: true",
      "copy: *b",
      "nums: [1, .inf, null]",
      "name: demo",
    ].join("\n");

    const jsonText = (await Array.fromAsync(
      from([yaml])
        .pipeThrough(new TextToEventTransformStream())
        .pipeThrough(new YAMLEventToJSONEventTransformStream())
        .pipeThrough(new EventToTextTransformStream({ summarize: true })),
    )).join("");

    expect(JSON.parse(jsonText)).toEqual({
      base: { ok: true },
      copy: { ok: true },
      nums: [1, null, null],
      name: "demo",
    });
  });

  it("supports makeDocument: false and propagates errors", async () => {
    const events = await Array.fromAsync(
      from(["a: 1\n"])
        .pipeThrough(new TextToEventTransformStream())
        .pipeThrough(new YAMLEventToJSONEventTransformStream({ makeDocument: false })),
    );
    expect(events).toEqual([
      { name: "startMap" },
      { name: "key", key: "a" },
      { name: "value", type: "number", value: 1 },
      { name: "endMap" },
    ]);

    await expect(
      Array.fromAsync(
        from(["a: *missing\n"])
          .pipeThrough(new TextToEventTransformStream())
          .pipeThrough(new YAMLEventToJSONEventTransformStream()),
      ),
    ).rejects.toThrow();

    await expect(
      Array.fromAsync(
        from(["--- &root\nself: *root\n"])
          .pipeThrough(new TextToEventTransformStream())
          .pipeThrough(new YAMLEventToJSONEventTransformStream()),
      ),
    ).rejects.toThrow(YAMLEventToJSONEventTransformStreamError);
  });
});
