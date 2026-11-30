import { describe, expect, test } from "vitest";
import * as json from "@simple-api-stream/json";
import { EventToObjectTransformStream, EventToTextTransformStream, TextToEventTransformStream } from "../index.js";
import { JSONEventToTOMLEventTransformStream } from "./index.js";

describe("JSONEventToTOMLEventTransformStream (@simple-api-stream/toml/json)", () => {
  test("pipes JSON text through SAJ -> SAT -> TOML text", async () => {
    const jsonText = JSON.stringify({
      title: "JSON to TOML",
      flag: true,
      count: 42,
      ignored: null,
      server: {
        host: "localhost",
        port: 8080,
      },
      tags: [
        { name: "alpha" },
        { name: "beta" },
      ],
    });

    const readable = new ReadableStream<string>({
      start(controller) {
        controller.enqueue(jsonText);
        controller.close();
      },
    });

    const tomlChunks = await Array.fromAsync(
      readable
        .pipeThrough(new json.TextToEventTransformStream())
        .pipeThrough(new JSONEventToTOMLEventTransformStream())
        .pipeThrough(new EventToTextTransformStream({ summarize: "document" })),
    );

    const [reparsed] = await Array.fromAsync(
      new ReadableStream<string>({
        start(controller) {
          controller.enqueue(tomlChunks.join(""));
          controller.close();
        },
      })
        .pipeThrough(new TextToEventTransformStream())
        .pipeThrough(new EventToObjectTransformStream()),
    );

    expect(reparsed).toEqual({
      title: "JSON to TOML",
      flag: true,
      count: 42,
      server: {
        host: "localhost",
        port: 8080,
      },
      tags: [
        { name: "alpha" },
        { name: "beta" },
      ],
    });
  });

  test("supports multiple documents and ObjectToEventTransformStream options", async () => {
    const ndjson = "{\"a\":1}\n{\"b\":2}\n";
    const readable = new ReadableStream<string>({
      start(controller) {
        controller.enqueue(ndjson);
        controller.close();
      },
    });

    const docs = await Array.fromAsync(
      readable
        .pipeThrough(new json.TextToEventTransformStream({ multiple: true }))
        .pipeThrough(new JSONEventToTOMLEventTransformStream({ multiple: true }))
        .pipeThrough(new EventToObjectTransformStream()),
    );

    expect(docs).toEqual([{ a: 1 }, { b: 2 }]);

    // Rejects unsupported null when unSupported: "error"
    await expect(
      Array.fromAsync(
        new ReadableStream<string>({
          start(controller) {
            controller.enqueue("{\"a\":null}");
            controller.close();
          },
        })
          .pipeThrough(new json.TextToEventTransformStream())
          .pipeThrough(new JSONEventToTOMLEventTransformStream({ unSupported: "error" })),
      ),
    ).rejects.toThrow();
  });
});
