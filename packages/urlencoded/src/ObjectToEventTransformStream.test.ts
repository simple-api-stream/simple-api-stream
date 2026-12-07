import { describe, expect, expectTypeOf, it } from "vitest";
import {
  ObjectToEventTransformStream,
  ObjectToEventTransformStreamError,
  type UrlEncodedEntryInput,
} from "./ObjectToEventTransformStream.js";
import type { UrlEncodedEntry } from "./EventToObjectTransformStream.js";
import type { SAUEventInterface } from "./event-interface/index.js";

function streamFrom<T>(items: Iterable<T>): ReadableStream<T> {
  return new ReadableStream<T>({
    start(controller) {
      for (const item of items) {
        controller.enqueue(item);
      }
      controller.close();
    },
  });
}

describe("ObjectToEventTransformStream", () => {
  it("streams [key, value] tuples in default entries mode with static input type guarantee", async () => {
    const defaultTransform = new ObjectToEventTransformStream();
    expectTypeOf(defaultTransform).toEqualTypeOf<TransformStream<UrlEncodedEntryInput, SAUEventInterface>>();

    const uspEvents = await Array.fromAsync(
      streamFrom(new URLSearchParams("a=1&a=2&b=hello")).pipeThrough(defaultTransform),
    );
    expect(uspEvents).toEqual([
      { name: "startDocument", kind: "urlencoded" },
      { name: "entry", key: "a", value: "1", hasValue: true },
      { name: "entry", key: "a", value: "2", hasValue: true },
      { name: "entry", key: "b", value: "hello", hasValue: true },
      { name: "endDocument" },
    ]);

    const d = new Date("2026-01-02T03:04:05.000Z");
    const entryEvents = await Array.fromAsync(
      streamFrom<UrlEncodedEntryInput>(
        Object.entries({
          str: "hi",
          num: 42,
          boolTrue: true,
          boolFalse: false,
          big: 99n,
          date: d,
          tags: ["a", "b", undefined],
          ignored: null,
        }),
      ).pipeThrough(new ObjectToEventTransformStream({ makeDocument: false })),
    );
    expect(entryEvents).toEqual([
      { name: "entry", key: "str", value: "hi", hasValue: true },
      { name: "entry", key: "num", value: "42", hasValue: true },
      { name: "entry", key: "boolTrue", value: "true", hasValue: true },
      { name: "entry", key: "boolFalse", value: "false", hasValue: true },
      { name: "entry", key: "big", value: "99", hasValue: true },
      { name: "entry", key: "date", value: "2026-01-02T03:04:05.000Z", hasValue: true },
      { name: "entry", key: "tags", value: "a", hasValue: true },
      { name: "entry", key: "tags", value: "b", hasValue: true },
    ]);

    // Empty stream still frames a document when makeDocument is true
    const emptyEvents = await Array.fromAsync(
      streamFrom<UrlEncodedEntry>([]).pipeThrough(new ObjectToEventTransformStream()),
    );
    expect(emptyEvents).toEqual([
      { name: "startDocument", kind: "urlencoded" },
      { name: "endDocument" },
    ]);
  });

  it("supports mode: 'urlSearchParams' and mode: 'object' with static input type enforcement", async () => {
    const uspTransform = new ObjectToEventTransformStream({ mode: "urlSearchParams" });
    expectTypeOf(uspTransform).toEqualTypeOf<TransformStream<URLSearchParams, SAUEventInterface>>();

    const uspEvents = await Array.fromAsync(
      streamFrom([new URLSearchParams("a=1&a=2")]).pipeThrough(uspTransform),
    );
    expect(uspEvents).toEqual([
      { name: "startDocument", kind: "urlencoded" },
      { name: "entry", key: "a", value: "1", hasValue: true },
      { name: "entry", key: "a", value: "2", hasValue: true },
      { name: "endDocument" },
    ]);

    const uspNoDoc = await Array.fromAsync(
      streamFrom([new URLSearchParams("k=v")]).pipeThrough(
        new ObjectToEventTransformStream({ mode: "urlSearchParams", makeDocument: false }),
      ),
    );
    expect(uspNoDoc).toEqual([{ name: "entry", key: "k", value: "v", hasValue: true }]);

    const objTransform = new ObjectToEventTransformStream({ mode: "object" });
    expectTypeOf(objTransform).toEqualTypeOf<TransformStream<Record<string, unknown>, SAUEventInterface>>();

    const objEvents = await Array.fromAsync(
      streamFrom([{ name: "Alice", tags: ["web", "streams"] }]).pipeThrough(objTransform),
    );
    expect(objEvents).toEqual([
      { name: "startDocument", kind: "urlencoded" },
      { name: "entry", key: "name", value: "Alice", hasValue: true },
      { name: "entry", key: "tags", value: "web", hasValue: true },
      { name: "entry", key: "tags", value: "streams", hasValue: true },
      { name: "endDocument" },
    ]);

    const objNoDoc = await Array.fromAsync(
      streamFrom([{ x: 1 }]).pipeThrough(
        new ObjectToEventTransformStream({ mode: "object", makeDocument: false }),
      ),
    );
    expect(objNoDoc).toEqual([{ name: "entry", key: "x", value: "1", hasValue: true }]);
  });

  it("supports custom mapEntry, unSupported strategies, and rejects invalid chunks per mode", async () => {
    type Item = { k: string, v: number };
    const mappedTransform = new ObjectToEventTransformStream({
      makeDocument: false,
      mapEntry: (item: Item, { skip }) => (item.k === "skip-me" ? skip : [item.k, item.v]),
    });
    expectTypeOf(mappedTransform).toEqualTypeOf<TransformStream<Item, SAUEventInterface>>();

    const mapped = await Array.fromAsync(
      streamFrom([
        { k: "a", v: 1 },
        { k: "skip-me", v: 2 },
      ]).pipeThrough(mappedTransform),
    );
    expect(mapped).toEqual([{ name: "entry", key: "a", value: "1", hasValue: true }]);

    await expect(
      Array.fromAsync(
        streamFrom<UrlEncodedEntryInput>([["bad", null]]).pipeThrough(
          new ObjectToEventTransformStream({ unSupported: "error" }),
        ),
      ),
    ).rejects.toBeInstanceOf(ObjectToEventTransformStreamError);

    const customEvents = await Array.fromAsync(
      streamFrom<UrlEncodedEntryInput>([["a", null], ["b", undefined]]).pipeThrough(
        new ObjectToEventTransformStream({
          makeDocument: false,
          unSupported: ({ value, skip }) => (value === null ? "NULL" : skip),
        }),
      ),
    );
    expect(customEvents).toEqual([{ name: "entry", key: "a", value: "NULL", hasValue: true }]);

    await expect(
      Array.fromAsync(
        streamFrom<UrlEncodedEntryInput>([["a", null]]).pipeThrough(
          new ObjectToEventTransformStream({
            unSupported: () => ({ nested: true }),
          }),
        ),
      ),
    ).rejects.toBeInstanceOf(ObjectToEventTransformStreamError);

    await expect(
      Array.fromAsync(
        streamFrom<UrlEncodedEntryInput>([["a", null]]).pipeThrough(
          new ObjectToEventTransformStream({
            unSupported: () => {
              throw new Error("boom");
            },
          }),
        ),
      ),
    ).rejects.toThrow("boom");

    await expect(
      Array.fromAsync(
        streamFrom<UrlEncodedEntryInput>([["a", null]]).pipeThrough(
          new ObjectToEventTransformStream({
            unSupported: () => {
              // eslint-disable-next-line @typescript-eslint/only-throw-error
              throw "string-err";
            },
          }),
        ),
      ),
    ).rejects.toThrow("string-err");

    await expect(
      Array.fromAsync(
        streamFrom(["not-a-tuple" as unknown as UrlEncodedEntry]).pipeThrough(
          new ObjectToEventTransformStream(),
        ),
      ),
    ).rejects.toBeInstanceOf(ObjectToEventTransformStreamError);

    await expect(
      Array.fromAsync(
        streamFrom([["only-key"] as unknown as UrlEncodedEntry]).pipeThrough(
          new ObjectToEventTransformStream(),
        ),
      ),
    ).rejects.toBeInstanceOf(ObjectToEventTransformStreamError);

    await expect(
      Array.fromAsync(
        streamFrom([{} as unknown as URLSearchParams]).pipeThrough(
          new ObjectToEventTransformStream({ mode: "urlSearchParams" }),
        ),
      ),
    ).rejects.toBeInstanceOf(ObjectToEventTransformStreamError);

    await expect(
      Array.fromAsync(
        streamFrom([new URLSearchParams() as unknown as Record<string, unknown>]).pipeThrough(
          new ObjectToEventTransformStream({ mode: "object" }),
        ),
      ),
    ).rejects.toBeInstanceOf(ObjectToEventTransformStreamError);

    await expect(
      Array.fromAsync(
        streamFrom([{ x: 1 }]).pipeThrough(
          new ObjectToEventTransformStream({
            mapEntry: (_item: { x: number }) => {
              throw new Error("entry mapper error");
            },
          }),
        ),
      ),
    ).rejects.toThrow("entry mapper error");

    await expect(
      Array.fromAsync(
        streamFrom([{ x: 1 }]).pipeThrough(
          new ObjectToEventTransformStream({
            mapEntry: (_item: { x: number }) => {
              // eslint-disable-next-line @typescript-eslint/only-throw-error
              throw "entry mapper string";
            },
          }),
        ),
      ),
    ).rejects.toThrow("entry mapper string");
  });
});
