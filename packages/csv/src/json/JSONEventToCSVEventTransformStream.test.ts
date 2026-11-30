import { describe, expect, it } from "vitest";
import * as json from "@simple-api-stream/json";
import { TextToEventTransformStream, EventToTextTransformStream } from "../index.js";
import { CSVEventToJSONEventTransformStream, JSONEventToCSVEventTransformStream } from "./index.js";

function fromIterable<T>(items: Iterable<T>): ReadableStream<T> {
  return new ReadableStream<T>({
    start(controller) {
      for (const item of items) controller.enqueue(item);
      controller.close();
    },
  });
}

describe("JSONEventToCSVEventTransformStream (@simple-api-stream/csv/json)", () => {
  it("round-trips headered CSV -> SAJ -> JSON -> SAJ -> SAC -> CSV", async () => {
    const csv = "id,name,note\r\n1,Alice,\"a, b\"\r\n2,Bob,\r\n";

    const jsonText = (await Array.fromAsync(
      fromIterable([csv])
        .pipeThrough(new TextToEventTransformStream({ header: true }))
        .pipeThrough(new CSVEventToJSONEventTransformStream())
        .pipeThrough(new json.EventToTextTransformStream({ summarize: "document" })),
    )).join("");

    const outCsv = (await Array.fromAsync(
      fromIterable([jsonText])
        .pipeThrough(new json.TextToEventTransformStream())
        .pipeThrough(new JSONEventToCSVEventTransformStream())
        .pipeThrough(new EventToTextTransformStream({ summarize: "document" })),
    )).join("");

    expect(outCsv).toBe(csv);
  });

  it("round-trips headerless CSV (array of arrays) without headers", async () => {
    const csv = "1,Alice\r\n2,Bob\r\n";

    const jsonText = (await Array.fromAsync(
      fromIterable([csv])
        .pipeThrough(new TextToEventTransformStream())
        .pipeThrough(new CSVEventToJSONEventTransformStream())
        .pipeThrough(new json.EventToTextTransformStream({ summarize: "document" })),
    )).join("");

    const outCsv = (await Array.fromAsync(
      fromIterable([jsonText])
        .pipeThrough(new json.TextToEventTransformStream())
        .pipeThrough(new JSONEventToCSVEventTransformStream())
        .pipeThrough(new EventToTextTransformStream({ summarize: "document" })),
    )).join("");

    expect(outCsv).toBe(csv);
  });

  it("supports NDJSON, comments, explicit headers, empty JSON array, and errors on invalid row values", async () => {
    const ndjson = "// comment\n{\"b\":2,\"a\":1}\n{\"a\":3,\"b\":4}\n";
    const csv = (await Array.fromAsync(
      fromIterable([ndjson])
        .pipeThrough(new json.TextToEventTransformStream({ multiple: true, allowComments: true }))
        .pipeThrough(new JSONEventToCSVEventTransformStream({ header: ["a", "b"] }))
        .pipeThrough(new EventToTextTransformStream({ lineBreak: "\n", summarize: "document" })),
    )).join("");

    expect(csv).toBe("a,b\n1,2\n3,4\n");

    // Empty JSON array with auto header emits nothing
    const emptyEvents = await Array.fromAsync(
      fromIterable(["[]"])
        .pipeThrough(new json.TextToEventTransformStream())
        .pipeThrough(new JSONEventToCSVEventTransformStream()),
    );
    expect(emptyEvents).toEqual([]);

    // Primitive row errors
    await expect(
      Array.fromAsync(
        fromIterable(["[123]"])
          .pipeThrough(new json.TextToEventTransformStream())
          .pipeThrough(new JSONEventToCSVEventTransformStream()),
      ),
    ).rejects.toThrow();
  });
});
