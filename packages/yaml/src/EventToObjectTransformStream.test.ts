import { describe, expect, it } from "vitest";
import {
  EventToObjectTransformStream,
  TextToEventTransformStream,
  EventToObjectTransformStreamError,
  type StreamEvent,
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
  it("handles empty documents, documentless EventToObjectTransformStreamError, __proto__ safety, and multiple: false", async () => {
    const reconstructor = new EventToObjectTransformStream();
    expect(reconstructor.status).toEqual({ multiple: true, mergeKeys: true, inDocument: false, depth: 0 });

    const docs = await Array.fromAsync(
      from(["---\n...\n---\n__proto__:\n  polluted: true\n"])
        .pipeThrough(new TextToEventTransformStream())
        .pipeThrough(reconstructor),
    );
    expect(docs[0]).toBeNull();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(docs[1], "__proto__")).toBe(true);

    // Without startDocument / endDocument -> flushed at end of stream
    const bare = await Array.fromAsync(
      from([{ name: "scalar" as const, type: "number" as const, value: 99 }])
        .pipeThrough(new EventToObjectTransformStream()),
    );
    expect(bare).toEqual([99]);

    await expect(
      Array.fromAsync(
        from(["---\n1\n---\n2\n"])
          .pipeThrough(new TextToEventTransformStream())
          .pipeThrough(new EventToObjectTransformStream({ multiple: false })),
      ),
    ).rejects.toThrow(EventToObjectTransformStreamError);
  });

  it("resolves YAML merge keys (<<: *base and <<: [*a, *b]) with explicit-key precedence", async () => {
    const yaml = [
      "a: &a",
      "  x: 1",
      "  y: 2",
      "b: &b",
      "  y: 20",
      "  z: 30",
      "single:",
      "  x: 100",
      "  <<: *a",
      "  w: 4",
      "multi:",
      "  <<: [*a, *b]",
      "  z: 300",
      "literal:",
      "  <<: not-a-mapping",
      "inlineMap:",
      "  <<: &im { p: 1 }",
      "plainInlineMap:",
      "  <<: { q: 2 }",
      "nonMapSeq:",
      "  <<: &ns [1, 2]",
      "anchoredSeq:",
      "  <<: &as [*a]",
    ].join("\n");

    const [merged] = await Array.fromAsync(
      from([yaml])
        .pipeThrough(new TextToEventTransformStream())
        .pipeThrough(new EventToObjectTransformStream()),
    );
    expect(merged).toEqual({
      a: { x: 1, y: 2 },
      b: { y: 20, z: 30 },
      single: { x: 100, y: 2, w: 4 },
      multi: { x: 1, y: 2, z: 300 },
      literal: { "<<": "not-a-mapping" },
      inlineMap: { p: 1 },
      plainInlineMap: { q: 2 },
      nonMapSeq: { "<<": [1, 2] },
      anchoredSeq: { x: 1, y: 2 },
    });

    const [unmerged] = await Array.fromAsync(
      from([yaml])
        .pipeThrough(new TextToEventTransformStream())
        .pipeThrough(new EventToObjectTransformStream({ mergeKeys: false })),
    ) as [Record<string, unknown>];
    expect(unmerged.single).toEqual({ "x": 100, "<<": { x: 1, y: 2 }, "w": 4 });
  });

  it("errors on unknown alias or malformed event sequences", async () => {
    await expect(
      Array.fromAsync(
        from(["a: *missing\n"])
          .pipeThrough(new TextToEventTransformStream())
          .pipeThrough(new EventToObjectTransformStream()),
      ),
    ).rejects.toThrow(EventToObjectTransformStreamError);

    const invalidSequences: StreamEvent[][] = [
      [{ name: "endDocument" }],
      [{ name: "startDocument", kind: "yaml" }, { name: "startDocument", kind: "yaml" }],
      [{ name: "startDocument", kind: "yaml" }, { name: "startMap" }, { name: "endDocument" }],
      [{ name: "startMap" }],
      [{ name: "endMap" }],
      [{ name: "startMap" }, { name: "key", key: "a" }, { name: "endMap" }],
      [{ name: "endArray" }],
      [{ name: "key", key: "a" }],
      [{ name: "startMap" }, { name: "key", key: "a" }, { name: "key", key: "b" }],
      [{ name: "startMap" }, { name: "scalar", type: "number", value: 1 }],
      [{ name: "scalar", type: "number", value: 1 }, { name: "scalar", type: "number", value: 2 }],
    ];

    for (const seq of invalidSequences) {
      await expect(
        Array.fromAsync(from(seq).pipeThrough(new EventToObjectTransformStream())),
      ).rejects.toThrow(EventToObjectTransformStreamError);
    }
  });
});
