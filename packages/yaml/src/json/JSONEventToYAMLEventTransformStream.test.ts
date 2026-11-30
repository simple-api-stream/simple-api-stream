import { TextToEventTransformStream } from "@simple-api-stream/json";
import { describe, expect, it } from "vitest";
import { EventToTextTransformStream } from "../index.js";
import { JSONEventToYAMLEventTransformStream } from "./index.js";

function from<T>(items: Iterable<T>): ReadableStream<T> {
  return new ReadableStream<T>({
    start(controller) {
      for (const item of items) controller.enqueue(item);
      controller.close();
    },
  });
}

describe("JSONEventToYAMLEventTransformStream", () => {
  it("streams JSONC directly to YAML text preserving comments", async () => {
    const jsonc = "// top comment\n{\"name\": \"demo\", \"items\": [1, true, null]}\n";
    const yaml = (await Array.fromAsync(
      from([jsonc])
        .pipeThrough(new TextToEventTransformStream({ allowComments: true }))
        .pipeThrough(new JSONEventToYAMLEventTransformStream())
        .pipeThrough(new EventToTextTransformStream({ comments: true, summarize: true })),
    )).join("");

    expect(yaml).toBe([
      "# top comment",
      "name: demo",
      "items:",
      "  - 1",
      "  - true",
      "  - null",
      "",
    ].join("\n"));
  });

  it("supports makeDocument: false, comments: false, and error events", async () => {
    const events = await Array.fromAsync(
      from(["// c\n{\"a\": 1}"])
        .pipeThrough(new TextToEventTransformStream({ allowComments: true }))
        .pipeThrough(new JSONEventToYAMLEventTransformStream({ makeDocument: false, comments: false })),
    );
    expect(events).toEqual([
      { name: "startMap" },
      { name: "key", key: "a" },
      { name: "scalar", type: "number", value: 1 },
      { name: "endMap" },
    ]);

    await expect(
      Array.fromAsync(
        from([{ name: "error" as const, error: new Error("seq error") }])
          .pipeThrough(new JSONEventToYAMLEventTransformStream()),
      ),
    ).rejects.toThrow("seq error");
  });
});
