import { describe, expect, it } from "vitest";
import {
  ResolveToEventReadableStream,
  EventToObjectTransformStream,
  EventToTextTransformStream,
  TextToEventTransformStream,
  EventToTextTransformStreamError,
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

describe("EventToTextTransformStream", () => {
  it("serializes block and flow collections, empty collections, comments, anchors, tags, aliases, and special numbers", async () => {
    const stream = new ResolveToEventReadableStream((r) => {
      r.startDocument();
      r.comment(" header");
      r.startMap({ anchor: "root", tag: "!doc" });
      r.comment(" inside mapping");
      r.key("title");
      r.scalar("string", "hello", { tag: "!!str" });
      r.key("quoted");
      r.scalar("string", "true");
      r.key("emptyMap");
      r.startMap({ anchor: "em" });
      r.endMap();
      r.key("emptySeq");
      r.startArray({ tag: "!empty" });
      r.endArray();
      r.key("flow");
      r.startArray({ flow: true, anchor: "f" });
      r.scalar("number", 1);
      r.scalar("number", Number.POSITIVE_INFINITY);
      r.scalar("number", Number.NEGATIVE_INFINITY);
      r.scalar("number", Number.NaN);
      r.scalar("boolean", true);
      r.scalar("boolean", false);
      r.scalar("null", null);
      r.startArray({ flow: true });
      r.alias("em");
      r.endArray();
      r.endArray();
      r.key("ref");
      r.alias("f");
      r.endMap();
      r.endDocument();

      // Second document triggers automatic ---
      r.startDocument();
      r.startMap({ flow: true });
      r.key("a");
      r.scalar("string", "x");
      r.key("b");
      r.scalar("number", 2);
      r.endMap();
      r.endDocument();
    });

    const serializer = new EventToTextTransformStream({
      comments: true,
      documentStart: true,
      summarize: "document",
    });
    expect(serializer.status.summarize).toBe("document");
    const docs = await Array.fromAsync(stream.pipeThrough(serializer));

    expect(docs).toEqual([
      [
        "---",
        "# header",
        "&root !doc",
        "# inside mapping",
        "title: !!str hello",
        "quoted: \"true\"",
        "emptyMap: &em {}",
        "emptySeq: !empty []",
        "flow: &f [1, .inf, -.inf, .nan, true, false, null, [*em]]",
        "ref: *f",
        "",
      ].join("\n"),
      "---\n{a: \"x\", b: 2}\n",
    ]);

    // Default summarize + comments: false + root empty mapping + flush without endDocument
    const bare = (await Array.fromAsync(
      from([
        { name: "comment" as const, comment: "ignored" },
        { name: "startMap" as const },
        { name: "endMap" as const },
      ]).pipeThrough(new EventToTextTransformStream({ comments: false, summarize: false })),
    )).join("");
    expect(bare).toBe("{}\n");

    // Non-empty anchored block child mapping
    const anchoredChild = (await Array.fromAsync(
      from([
        { name: "startMap" as const },
        { name: "key" as const, key: "sub" },
        { name: "startMap" as const, anchor: "s" },
        { name: "key" as const, key: "k" },
        { name: "scalar" as const, type: "number" as const, value: 1 },
        { name: "endMap" as const },
        { name: "endMap" as const },
      ]).pipeThrough(new EventToTextTransformStream({ summarize: true })),
    )).join("");
    expect(anchoredChild).toBe("sub: &s\n  k: 1\n");
  });

  it("round-trips nested objects and sequences through YAML text", async () => {
    const input = "a: 1\nnested:\n  - x: true\n    y: null\n  - z: \"line1\\nline2\"\n";
    const out = (await Array.fromAsync(
      from([input])
        .pipeThrough(new TextToEventTransformStream())
        .pipeThrough(new EventToTextTransformStream({ summarize: true })),
    )).join("");

    const [reparsed] = await Array.fromAsync(
      from([out])
        .pipeThrough(new TextToEventTransformStream())
        .pipeThrough(new EventToObjectTransformStream()),
    );
    expect(reparsed).toEqual({
      a: 1,
      nested: [
        { x: true, y: null },
        { z: "line1\nline2" },
      ],
    });
  });

  it("supports ResolveToEventReadableStream manual close, cancel, reject, and dispose", async () => {
    const manual = new ResolveToEventReadableStream();
    manual.startDocument();
    manual.scalar("string", "ok");
    manual.endDocument();
    manual.close();
    manual.close();
    expect(await Array.fromAsync(manual)).toHaveLength(3);

    const disposed = new ResolveToEventReadableStream();
    disposed[Symbol.dispose]();
    expect(await Array.fromAsync(disposed)).toEqual([]);

    const failing = new ResolveToEventReadableStream(() => Promise.reject(new Error("boom")));
    await expect(Array.fromAsync(failing)).rejects.toThrow("boom");

    let rejectLater!: (err: Error) => void;
    const cancelFirst = new ResolveToEventReadableStream(() => new Promise<void>((_, reject) => {
      rejectLater = reject;
    }));
    await cancelFirst.getReader().cancel();
    rejectLater(new Error("ignored"));
    await Promise.resolve();
  });

  it("errors on invalid options or event sequences", async () => {
    expect(() => new EventToTextTransformStream({ indent: 0 })).toThrow(EventToTextTransformStreamError);

    const invalidSequences: StreamEvent[][] = [
      [{ name: "startDocument", kind: "yaml" }, { name: "startDocument", kind: "yaml" }],
      [{ name: "endDocument" }],
      [{ name: "startDocument", kind: "yaml" }, { name: "startMap" }, { name: "endDocument" }],
      [{ name: "key", key: "a" }],
      [{ name: "startMap" }, { name: "key", key: "a" }, { name: "key", key: "b" }],
      [{ name: "startMap" }, { name: "key", key: "a" }, { name: "endMap" }],
      [{ name: "endMap" }],
      [{ name: "endArray" }],
      [{ name: "startMap" }],
    ];

    for (const seq of invalidSequences) {
      await expect(
        Array.fromAsync(from(seq).pipeThrough(new EventToTextTransformStream())),
      ).rejects.toThrow(EventToTextTransformStreamError);
    }
  });
});
