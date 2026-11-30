import { EventToObjectTransformStream, EventToTextTransformStream } from "@simple-api-stream/toml";
import { describe, expect, it } from "vitest";
import { TextToEventTransformStream } from "../index.js";
import { INIEventToTOMLEventTransformStream } from "./index.js";

function from<T>(items: Iterable<T>): ReadableStream<T> {
  return new ReadableStream<T>({
    start(controller) {
      for (const item of items) controller.enqueue(item);
      controller.close();
    },
  });
}

describe("INIEventToTOMLEventTransformStream", () => {
  it("streams INI text directly to TOML text preserving comments and order", async () => {
    const ini = [
      "; top comment",
      "title = My App",
      "[server]",
      "# host comment",
      "host = 127.0.0.1",
      "port = 8080",
      "",
    ].join("\n");

    const toml = (await Array.fromAsync(
      from([ini])
        .pipeThrough(new TextToEventTransformStream({ comments: true }))
        .pipeThrough(new INIEventToTOMLEventTransformStream())
        .pipeThrough(new EventToTextTransformStream({ comments: true, summarize: true })),
    )).join("");

    expect(toml).toBe([
      "# top comment",
      "title = \"My App\"",
      "[server]",
      "# host comment",
      "host = \"127.0.0.1\"",
      "port = \"8080\"",
      "",
    ].join("\n"));
  });

  it("supports makeDocument: false and comments: false", async () => {
    const events = await Array.fromAsync(
      from(["; c\na = 1\n"])
        .pipeThrough(new TextToEventTransformStream({ comments: true }))
        .pipeThrough(new INIEventToTOMLEventTransformStream({ makeDocument: false, comments: false })),
    );
    expect(events).toEqual([
      { name: "key", path: ["a"] },
      { name: "value", type: "string", value: "1" },
    ]);
  });

  it("supports splitDots option for dotted INI section names", async () => {
    const ini = "[db.primary]\nhost = localhost\n";

    const [nested] = await Array.fromAsync(
      from([ini])
        .pipeThrough(new TextToEventTransformStream())
        .pipeThrough(new INIEventToTOMLEventTransformStream({ splitDots: true }))
        .pipeThrough(new EventToObjectTransformStream()),
    );
    expect(nested).toEqual({ db: { primary: { host: "localhost" } } });

    const [flat] = await Array.fromAsync(
      from([ini])
        .pipeThrough(new TextToEventTransformStream())
        .pipeThrough(new INIEventToTOMLEventTransformStream({ splitDots: false }))
        .pipeThrough(new EventToObjectTransformStream()),
    );
    expect(flat).toEqual({ "db.primary": { host: "localhost" } });
  });
});
