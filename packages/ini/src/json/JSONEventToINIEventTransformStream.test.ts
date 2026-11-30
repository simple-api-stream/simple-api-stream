import { TextToEventTransformStream } from "@simple-api-stream/json";
import { describe, expect, it } from "vitest";
import { EventToTextTransformStream } from "../index.js";
import { JSONEventToINIEventTransformStream } from "./index.js";

function from<T>(items: Iterable<T>): ReadableStream<T> {
  return new ReadableStream<T>({
    start(controller) {
      for (const item of items) controller.enqueue(item);
      controller.close();
    },
  });
}

describe("JSONEventToINIEventTransformStream", () => {
  it("converts JSON text to INI text via SAJ -> SAI", async () => {
    const json = JSON.stringify({
      title: "App",
      server: {
        host: "localhost",
        port: 8080,
      },
    });

    const ini = (await Array.fromAsync(
      from([json])
        .pipeThrough(new TextToEventTransformStream())
        .pipeThrough(new JSONEventToINIEventTransformStream())
        .pipeThrough(new EventToTextTransformStream({ summarize: true })),
    )).join("");

    expect(ini).toBe("title=App\n[server]\nhost=localhost\nport=8080\n");
  });

  it("propagates errors for non-object JSON roots", async () => {
    await expect(
      Array.fromAsync(
        from(["[1, 2, 3]"])
          .pipeThrough(new TextToEventTransformStream())
          .pipeThrough(new JSONEventToINIEventTransformStream()),
      ),
    ).rejects.toThrow();
  });
});
