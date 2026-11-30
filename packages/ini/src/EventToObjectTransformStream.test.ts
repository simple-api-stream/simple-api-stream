import { describe, expect, it } from "vitest";
import {
  TextToEventTransformStream,
  EventToObjectTransformStream,
  EventToObjectTransformStreamError,
} from "./index.js";

function from<T>(items: Iterable<T>): ReadableStream<T> {
  return new ReadableStream<T>({
    start(controller) {
      for (const item of items) controller.enqueue(item);
      controller.close();
    },
  });
}

describe("EventToObjectTransformStream", () => {
  it("reconstructs root entries and sections with last-write-wins for duplicates", async () => {
    const ini = [
      "; ignored comment",
      "root = first",
      "root = second",
      "db = overwritten-by-section",
      "[db]",
      "host = db1",
      "port = 5432",
      "[db]",
      "host = db2",
    ].join("\n");

    const reconstructor = new EventToObjectTransformStream();
    expect(reconstructor.status).toEqual({ inDocument: false, currentSection: null });

    const objs = await Array.fromAsync(
      from([ini])
        .pipeThrough(new TextToEventTransformStream({ comments: true }))
        .pipeThrough(reconstructor),
    );

    expect(objs).toEqual([
      {
        root: "second",
        db: {
          host: "db2",
          port: "5432",
        },
      },
    ]);
  });

  it("safely handles __proto__ keys without polluting Object.prototype", async () => {
    const ini = "[__proto__]\npolluted = yes\n";
    const [obj] = await Array.fromAsync(
      from([ini])
        .pipeThrough(new TextToEventTransformStream())
        .pipeThrough(new EventToObjectTransformStream()),
    );

    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(obj, "__proto__")).toBe(true);
  });

  it("handles events without startDocument/endDocument", async () => {
    const objs = await Array.fromAsync(
      from([
        { name: "entry" as const, key: "a", value: "1" },
      ]).pipeThrough(new EventToObjectTransformStream()),
    );
    expect(objs).toEqual([{ a: "1" }]);
  });

  it("errors on duplicate startDocument, unclosed document, or unexpected endDocument", async () => {
    await expect(
      Array.fromAsync(
        from([
          { name: "startDocument" as const, kind: "ini" as const },
          { name: "startDocument" as const, kind: "ini" as const },
        ]).pipeThrough(new EventToObjectTransformStream()),
      ),
    ).rejects.toThrow(EventToObjectTransformStreamError);

    await expect(
      Array.fromAsync(
        from([{ name: "startDocument" as const, kind: "ini" as const }])
          .pipeThrough(new EventToObjectTransformStream()),
      ),
    ).rejects.toThrow(EventToObjectTransformStreamError);

    await expect(
      Array.fromAsync(
        from([{ name: "endDocument" as const }])
          .pipeThrough(new EventToObjectTransformStream()),
      ),
    ).rejects.toThrow(EventToObjectTransformStreamError);
  });
});
