import { describe, expect, expectTypeOf, it } from "vitest";
import { BinaryToEventTransformStream } from "./BinaryToEventTransformStream.js";
import {
  EventToObjectTransformStream,
  EventToObjectTransformStreamError,
  type UrlEncodedEntry,
  type UrlEncodedObject,
} from "./EventToObjectTransformStream.js";
import type { SAUEventInterface } from "./event-interface/index.js";

const enc = new TextEncoder();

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

function streamFromBytes(bytes: Uint8Array): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
}

describe("EventToObjectTransformStream", () => {
  it("streams [key, value] tuples by default with static return type guarantee", async () => {
    const raw = enc.encode("a=1&b=1&b=2&__proto__=safe");
    const defaultStream = streamFromBytes(raw)
      .pipeThrough(new BinaryToEventTransformStream())
      .pipeThrough(new EventToObjectTransformStream());
    expectTypeOf(defaultStream).toEqualTypeOf<ReadableStream<UrlEncodedEntry>>();

    const tuples = await Array.fromAsync(defaultStream);
    expect(tuples).toEqual([
      ["a", "1"],
      ["b", "1"],
      ["b", "2"],
      ["__proto__", "safe"],
    ]);
    expect(new URLSearchParams(tuples).getAll("b")).toEqual(["1", "2"]);
  });

  it("supports mode: 'urlSearchParams' and mode: 'object' with exact inferred output types", async () => {
    const raw = enc.encode("a=1&b=1&b=2&b=3&__proto__=safe");

    const uspStream = streamFromBytes(raw)
      .pipeThrough(new BinaryToEventTransformStream())
      .pipeThrough(new EventToObjectTransformStream({ mode: "urlSearchParams" }));
    expectTypeOf(uspStream).toEqualTypeOf<ReadableStream<URLSearchParams>>();
    const [params] = await Array.fromAsync(uspStream);
    expect(params).toBeInstanceOf(URLSearchParams);
    expect(params.getAll("b")).toEqual(["1", "2", "3"]);

    const autoStream = streamFromBytes(raw)
      .pipeThrough(new BinaryToEventTransformStream())
      .pipeThrough(new EventToObjectTransformStream({ mode: "object" }));
    expectTypeOf(autoStream).toEqualTypeOf<ReadableStream<UrlEncodedObject>>();
    const [autoObj] = await Array.fromAsync(autoStream);
    expect(autoObj.a).toBe("1");
    expect(autoObj.b).toEqual(["1", "2", "3"]);
    expect(Object.prototype.hasOwnProperty.call(autoObj, "__proto__")).toBe(true);
    expect(Object.getOwnPropertyDescriptor(autoObj, "__proto__")?.value).toBe("safe");

    const arrayStream = streamFromBytes(raw)
      .pipeThrough(new BinaryToEventTransformStream())
      .pipeThrough(new EventToObjectTransformStream({ mode: "object", duplicates: "array" }));
    expectTypeOf(arrayStream).toEqualTypeOf<ReadableStream<Record<string, string[]>>>();
    const [arrayObj] = await Array.fromAsync(arrayStream);
    expect(arrayObj.a).toEqual(["1"]);
    expect(arrayObj.b).toEqual(["1", "2", "3"]);

    const lastStream = streamFromBytes(raw)
      .pipeThrough(new BinaryToEventTransformStream())
      .pipeThrough(new EventToObjectTransformStream({ mode: "object", duplicates: "last" }));
    expectTypeOf(lastStream).toEqualTypeOf<ReadableStream<Record<string, string>>>();
    const [lastObj] = await Array.fromAsync(lastStream);
    expect(lastObj.b).toBe("3");

    const firstStream = streamFromBytes(raw)
      .pipeThrough(new BinaryToEventTransformStream())
      .pipeThrough(new EventToObjectTransformStream({ mode: "object", duplicates: "first" }));
    expectTypeOf(firstStream).toEqualTypeOf<ReadableStream<Record<string, string>>>();
    const [firstObj] = await Array.fromAsync(firstStream);
    expect(firstObj.b).toBe("1");

    // Document-less object stream flushes at EOF
    const [doclessObj] = await Array.fromAsync(
      streamFromBytes(enc.encode("x=1"))
        .pipeThrough(new BinaryToEventTransformStream({ skipDocument: true }))
        .pipeThrough(new EventToObjectTransformStream({ mode: "object" })),
    );
    expect(doclessObj).toEqual({ x: "1" });
  });

  it("supports custom mapEntry with skip, hasValue, entryIndex, and inferred return type", async () => {
    const mappedStream = streamFrom<SAUEventInterface>([
      { name: "startDocument", kind: "urlencoded" },
      { name: "entry", key: "keep", value: "42" },
      { name: "entry", key: "drop", value: "0", hasValue: true },
      { name: "entry", key: "flag", value: "", hasValue: false },
      { name: "endDocument" },
    ]).pipeThrough(
      new EventToObjectTransformStream({
        mapEntry: ({ key, value, hasValue, entryIndex, skip }) => {
          if (key === "drop") return skip;
          return { key, value, hasValue, entryIndex };
        },
      }),
    );
    expectTypeOf(mappedStream).toEqualTypeOf<
      ReadableStream<{ key: string, value: string, hasValue: boolean, entryIndex: number }>
    >();
    expect(await Array.fromAsync(mappedStream)).toEqual([
      { key: "keep", value: "42", hasValue: true, entryIndex: 0 },
      { key: "flag", value: "", hasValue: false, entryIndex: 2 },
    ]);
  });

  it("errors on invalid document sequences and mapper exceptions", async () => {
    await expect(
      Array.fromAsync(
        streamFrom<SAUEventInterface>([
          { name: "startDocument", kind: "urlencoded" },
          { name: "startDocument", kind: "urlencoded" },
        ]).pipeThrough(new EventToObjectTransformStream()),
      ),
    ).rejects.toBeInstanceOf(EventToObjectTransformStreamError);

    await expect(
      Array.fromAsync(
        streamFrom<SAUEventInterface>([{ name: "endDocument" }]).pipeThrough(
          new EventToObjectTransformStream(),
        ),
      ),
    ).rejects.toBeInstanceOf(EventToObjectTransformStreamError);

    await expect(
      Array.fromAsync(
        streamFrom<SAUEventInterface>([
          { name: "startDocument", kind: "urlencoded" },
        ]).pipeThrough(new EventToObjectTransformStream()),
      ),
    ).rejects.toBeInstanceOf(EventToObjectTransformStreamError);

    await expect(
      Array.fromAsync(
        streamFrom<SAUEventInterface>([
          { name: "entry", key: "a", value: "1" },
        ]).pipeThrough(
          new EventToObjectTransformStream({
            mapEntry: () => {
              throw new Error("map boom");
            },
          }),
        ),
      ),
    ).rejects.toThrow("map boom");

    await expect(
      Array.fromAsync(
        streamFrom<SAUEventInterface>([
          { name: "entry", key: "a", value: "1" },
        ]).pipeThrough(
          new EventToObjectTransformStream({
            mapEntry: () => {
              // eslint-disable-next-line @typescript-eslint/only-throw-error
              throw "map string error";
            },
          }),
        ),
      ),
    ).rejects.toThrow("map string error");
  });
});
