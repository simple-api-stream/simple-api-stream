import { EventToTextTransformStream } from "@simple-api-stream/json";
import { describe, expect, it } from "vitest";
import { TextToEventTransformStream } from "../index.js";
import { INIEventToJSONEventTransformStream } from "./index.js";

function from<T>(items: Iterable<T>): ReadableStream<T> {
  return new ReadableStream<T>({
    start(controller) {
      for (const item of items) controller.enqueue(item);
      controller.close();
    },
  });
}

describe("INIEventToJSONEventTransformStream", () => {
  it("converts INI text to JSON text via SAI -> SAJ", async () => {
    const ini = "global = yes\n[server]\nhost = localhost\nhost = 127.0.0.1\n";
    const jsonText = (await Array.fromAsync(
      from([ini])
        .pipeThrough(new TextToEventTransformStream())
        .pipeThrough(new INIEventToJSONEventTransformStream())
        .pipeThrough(new EventToTextTransformStream({ summarize: true })),
    )).join("");

    expect(JSON.parse(jsonText)).toEqual({
      global: "yes",
      server: {
        host: "127.0.0.1",
      },
    });
  });

  it("supports makeDocument: false", async () => {
    const events = await Array.fromAsync(
      from(["a = 1\n"])
        .pipeThrough(new TextToEventTransformStream())
        .pipeThrough(new INIEventToJSONEventTransformStream({ makeDocument: false })),
    );
    expect(events).toEqual([
      { name: "startMap" },
      { name: "key", key: "a" },
      { name: "value", type: "string", value: "1" },
      { name: "endMap" },
    ]);
  });
});
