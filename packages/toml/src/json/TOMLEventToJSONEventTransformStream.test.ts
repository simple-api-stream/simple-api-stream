import { describe, expect, test } from "vitest";
import { EventToTextTransformStream } from "@simple-api-stream/json";
import { ResolveToEventReadableStream, TextToEventTransformStream } from "../index.js";
import { TOMLEventToJSONEventTransformStream } from "./index.js";

describe("TOMLEventToJSONEventTransformStream (@simple-api-stream/toml/json)", () => {
  test("pipes TOML text through SAT -> SAJ -> JSON text", async () => {
    const toml = `
title = "TOML to JSON"
flag = true
nan_val = nan
[server]
host = "localhost"
port = 8080
[[tags]]
name = "alpha"
[[tags]]
name = "beta"
`;
    const readable = new ReadableStream<string>({
      start(controller) {
        controller.enqueue(toml);
        controller.close();
      },
    });

    const jsonChunks: string[] = [];
    await readable
      .pipeThrough(new TextToEventTransformStream())
      .pipeThrough(new TOMLEventToJSONEventTransformStream())
      .pipeThrough(new EventToTextTransformStream({ summarize: true }))
      .pipeTo(new WritableStream({
        write(chunk) {
          jsonChunks.push(chunk);
        },
      }));

    expect(JSON.parse(jsonChunks.join(""))).toEqual({
      title: "TOML to JSON",
      flag: true,
      nan_val: null,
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

  test("handles null values and stream flush without endDocument", async () => {
    const stream = new ResolveToEventReadableStream((r) => {
      r.key(["n"]);
      r.value("string", null as unknown as string);
    });
    const events: unknown[] = [];
    await stream
      .pipeThrough(new TOMLEventToJSONEventTransformStream())
      .pipeTo(new WritableStream({
        write(event) {
          events.push(event);
        },
      }));
    expect(events).toEqual([
      { name: "startDocument", kind: "json" },
      { name: "startMap" },
      { name: "key", key: "n" },
      { name: "value", type: "null", value: null },
      { name: "endMap" },
      { name: "endDocument" },
    ]);
  });

  test("omits startDocument and endDocument when makeDocument is false", async () => {
    const stream = new ResolveToEventReadableStream((r) => {
      r.key(["a"]);
      r.value("integer", 1);
    });
    const events = await Array.fromAsync(
      stream.pipeThrough(new TOMLEventToJSONEventTransformStream({ makeDocument: false })),
    );
    expect(events).toEqual([
      { name: "startMap" },
      { name: "key", key: "a" },
      { name: "value", type: "number", value: 1 },
      { name: "endMap" },
    ]);
  });
});
