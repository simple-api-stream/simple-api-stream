import { describe, expect, test } from "vitest";
import type * as json from "./index.js";
import { TextToEventTransformStream, EventToObjectTransformStream } from "./index.js";
import { EventToObjectTransformStreamError } from "./EventToObjectTransformStream.js";
import type { EventToObjectTransformStreamOptions } from "./EventToObjectTransformStream.js";

type SAJEventInterface = json.StreamEvent;

test("single error", async ({ expect }) => {
  const { readable, writable, status } = new EventToObjectTransformStream();
  const wait2 = (async () => {
    const writer = writable.getWriter();
    await writer.write({ name: "value", type: "null", value: null });
    await writer.write({ name: "value", type: "string", value: "hoge" });
    await writer.close();
  })();
  const wait = Array.fromAsync(readable);
  expect(status).toEqual({
    current: undefined,
    stackedList: [],
    state: "startEntry",
  });
  await expect(wait).rejects.toThrow(expect.any(EventToObjectTransformStreamError));
  await expect(wait2).rejects.toThrow(expect.any(EventToObjectTransformStreamError));
});

describe("pattern", (it) => {
  const entries: {
    name: string
    options?: Partial<EventToObjectTransformStreamOptions>
    input: SAJEventInterface[]
    output: unknown[]
  }[] = [
    {
      name: "all type",
      input: [
        { name: "startMap" },
        { name: "key", key: "num" },
        { name: "value", type: "number", value: 0 },
        { name: "key", key: "str" },
        { name: "value", type: "string", value: "value" },
        { name: "key", key: "bool1" },
        { name: "value", type: "boolean", value: true },
        { name: "key", key: "bool2" },
        { name: "value", type: "boolean", value: false },
        { name: "key", key: "nullable" },
        { name: "value", type: "null", value: null },
        { name: "key", key: "arry" },
        { name: "startArray" },
        { name: "value", type: "string", value: "test" },
        { name: "endArray" },
        { name: "endMap" },
      ],
      output: [
        {
          num: 0,
          str: "value",
          bool1: true,
          bool2: false,
          nullable: null,
          arry: [
            "test",
          ],
        },
      ],
    },
    {
      name: "simple value number",
      input: [
        { name: "value", type: "number", value: 1 },
      ],
      output: [1],
    },
    {
      name: "simple value string",
      input: [
        { name: "value", type: "string", value: "hoge" },
      ],
      output: ["hoge"],
    },
    {
      name: "simple value boolean",
      input: [
        { name: "value", type: "boolean", value: false },
      ],
      output: [false],

    },
    {
      name: "simple value null",
      input: [
        { name: "value", type: "null", value: null },
      ],
      output: [null],
    },
    {
      name: "multiple test",
      options: { multiple: true },
      input: [
        { name: "value", type: "boolean", value: true },
        { name: "value", type: "boolean", value: false },
      ],
      output: [
        true,
        false,
      ],
    },
    {
      name: "prototype",
      input: [
        { name: "startMap" },
        { name: "key", key: "prototype" },
        { name: "value", type: "string", value: "hoge" },
        { name: "endMap" },
      ],
      output: [
        { prototype: "hoge" },
      ],
    },
    {
      name: "__proto__",
      input: [
        { name: "startMap" },
        { name: "key", key: "__proto__" },
        { name: "value", type: "string", value: "hoge" },
        { name: "endMap" },
      ],
      output: [
        { ["__proto__"]: "hoge" },
      ],
    },
    {
      name: "array in object",
      input: [
        { name: "startArray" },
        { name: "startMap" },
        { name: "key", key: "value" },
        { name: "value", type: "string", value: "fuga" },
        { name: "endMap" },
        { name: "endArray" },
      ],
      output: [
        [
          {
            value: "fuga",
          },
        ],
      ],
    },
    {
      name: "object in array",
      input: [
        { name: "startMap" },
        { name: "key", key: "value" },
        { name: "startArray" },
        { name: "value", type: "number", value: 100 },
        { name: "endArray" },
        { name: "endMap" },
      ],
      output: [
        {
          value: [100],
        },
      ],
    },
    {
      name: "array in array",
      input: [
        { name: "startArray" },
        { name: "startArray" },
        { name: "value", type: "string", value: "fuga" },
        { name: "endArray" },
        { name: "endArray" },
      ],
      output: [
        [
          [
            "fuga",
          ],
        ],
      ],
    },
    {
      name: "with startDocument and endDocument",
      input: [
        { name: "startDocument", kind: "json" },
        { name: "startMap" },
        { name: "key", key: "a" },
        { name: "value", type: "number", value: 1 },
        { name: "endMap" },
        { name: "endDocument" },
      ],
      output: [
        { a: 1 },
      ],
    },
    {
      name: "object in object",
      input: [
        { name: "startMap" },
        { name: "key", key: "value" },
        { name: "startMap" },
        { name: "key", key: "value2" },
        { name: "value", type: "number", value: 100 },
        { name: "endMap" },
        { name: "endMap" },
      ],
      output: [
        {
          value: {
            value2: 100,
          },
        },
      ],
    },
  ];
  it.each(entries)("$name", async ({ input, output, options }) => {
    const result = await (() => {
      const { readable, writable } = new EventToObjectTransformStream(options);
      void (async () => {
        const writer = writable.getWriter();
        for (const entry of input) {
          await writer.write(entry);
        }
        await writer.close();
      })();
      return Array.fromAsync(readable);
    })();
    expect(result).toEqual(output);
  });
});

describe("error pattern", (it) => {
  const entries: {
    name: string
    options?: Partial<EventToObjectTransformStreamOptions>
    input: SAJEventInterface[]
    output:
      Record<"read" | "write", {
        error: (string | RegExp | (new (...args: (ConstructorParameters<typeof EventToObjectTransformStreamError>)) => unknown) | Error | undefined)[]
      } | {
        result: unknown[] | undefined
      }>
  }[] = [
    {
      name: "Incomplete JSON structure",
      input: [
        { name: "startArray" },
      ],
      output: {
        read: {
          error: [
            "Incomplete JSON structure",
            EventToObjectTransformStreamError,
          ],
        },
        write: {
          error: [
            "Incomplete JSON structure",
            EventToObjectTransformStreamError,
          ],
        },
      },
    },
    {
      name: "Unexpected endMap in array",
      input: [
        { name: "startArray" },
        { name: "endMap" },
      ],
      output: {
        read: {
          error: [
            "Unexpected endMap in array",
            EventToObjectTransformStreamError,
          ],
        },
        write: {
          error: [
            "Unexpected endMap in array",
            EventToObjectTransformStreamError,
          ],
        },
      },
    },
    {
      name: "Unexpected endMap after key",
      input: [
        { name: "startMap" },
        { name: "key", key: "value" },
        { name: "endMap" },
      ],
      output: {
        read: {
          error: [
            "Unexpected endMap after key",
            EventToObjectTransformStreamError,
          ],
        },
        write: {
          error: [
            "Unexpected endMap after key",
            EventToObjectTransformStreamError,
          ],
        },
      },
    },
    {
      name: "Unexpected endArray at root",
      input: [
        { name: "endArray" },
      ],
      output: {
        read: {
          error: [
            "Unexpected endArray at root",
            EventToObjectTransformStreamError,
          ],
        },
        write: {
          error: [
            "Unexpected endArray at root",
            EventToObjectTransformStreamError,
          ],
        },
      },
    },
    {
      name: "Unexpected startArray in object",
      input: [
        { name: "startMap" },
        { name: "startArray" },
      ],
      output: {
        read: {
          error: [
            "Unexpected startArray in object",
            EventToObjectTransformStreamError,
          ],
        },
        write: {
          error: [
            "Unexpected startArray in object",
            EventToObjectTransformStreamError,
          ],
        },
      },
    },
    {
      name: "Unexpected nested startDocument",
      input: [
        { name: "startDocument", kind: "json" },
        { name: "startDocument", kind: "json" },
      ],
      output: {
        read: {
          error: [
            "Unexpected startDocument at root",
            EventToObjectTransformStreamError,
          ],
        },
        write: {
          error: [
            "Unexpected startDocument at root",
            EventToObjectTransformStreamError,
          ],
        },
      },
    },
    {
      name: "Unexpected endDocument at root",
      input: [
        { name: "endDocument" },
      ],
      output: {
        read: {
          error: [
            "Unexpected endDocument at root",
            EventToObjectTransformStreamError,
          ],
        },
        write: {
          error: [
            "Unexpected endDocument at root",
            EventToObjectTransformStreamError,
          ],
        },
      },
    },
    {
      name: "Incomplete document without endDocument",
      input: [
        { name: "startDocument", kind: "json" },
        { name: "value", type: "number", value: 1 },
      ],
      output: {
        read: {
          error: [
            "Incomplete JSON structure",
            EventToObjectTransformStreamError,
          ],
        },
        write: {
          error: [
            "Incomplete JSON structure",
            EventToObjectTransformStreamError,
          ],
        },
      },
    },
  ];
  it.each(entries)("$name", async ({ input, output: { read, write }, options }) => {
    const [readed, writed] = (() => {
      const { readable, writable } = new EventToObjectTransformStream(options);
      const write = (async () => {
        const writer = writable.getWriter();
        for (const entry of input) {
          await writer.write(entry);
        }
        await writer.close();
      })();
      const read = Array.fromAsync(readable);
      return [read, write];
    })();
    for (const [name, resultType, result] of [
      ["read", read, readed],
      ["write", write, writed],
    ] as const)
      if ("error" in resultType) {
        for (const error of resultType.error)
          await expect(result, `${name} throw`).rejects.toThrow(error);
      }
      else {
        if (resultType.result === undefined)
          await expect(result, `${name} result`).resolves.toBeUndefined();
        else
          await expect(result, `${name} result`).resolves.toEqual(resultType.result);
      }
  });
});

test("pipeThrough TextToEventTransformStream -> EventToObjectTransformStream with default options", async ({ expect }) => {
  const source = new ReadableStream<string>({
    start(controller) {
      controller.enqueue(`{"hello":`);
      controller.enqueue(`"world", "n": 42}`);
      controller.close();
    },
  });
  const objects = source
    .pipeThrough(new TextToEventTransformStream())
    .pipeThrough(new EventToObjectTransformStream());
  await expect(Array.fromAsync(objects)).resolves.toEqual([{ hello: "world", n: 42 }]);
});

test("pipeThrough TextToEventTransformStream -> EventToObjectTransformStream with multiple: true", async ({ expect }) => {
  const source = new ReadableStream<string>({
    start(controller) {
      controller.enqueue(`{"a":1}\n{"b":2}`);
      controller.close();
    },
  });
  const objects = source
    .pipeThrough(new TextToEventTransformStream({ multiple: true }))
    .pipeThrough(new EventToObjectTransformStream({ multiple: true }));
  await expect(Array.fromAsync(objects)).resolves.toEqual([{ a: 1 }, { b: 2 }]);
});

test("reports explicit state names across transitions", async ({ expect }) => {
  const stream = new EventToObjectTransformStream();
  const writer = stream.writable.getWriter();
  const readed = Array.fromAsync(stream.readable);

  expect(stream.status.state).toBe("startEntry");
  await writer.write({ name: "startMap" });
  expect(stream.status.state).toBe("inObject");
  await writer.write({ name: "key", key: "arr" });
  expect(stream.status.state).toBe("inObjectExpectingValue");
  await writer.write({ name: "startArray" });
  expect(stream.status.state).toBe("inArray");
  await writer.write({ name: "endArray" });
  expect(stream.status.state).toBe("inObject");
  await writer.write({ name: "endMap" });
  expect(stream.status.state).toBe("done");
  await writer.close();
  await expect(readed).resolves.toEqual([{ arr: [] }]);
});

test("pipeThrough TextToEventTransformStream with multiple: json-seq and errorToEvent: true skips broken records", async ({ expect }) => {
  const source = new ReadableStream<string>({
    start(controller) {
      controller.enqueue("\x1E{\"a\":1}\n\x1E{\"b\":bad}\n\x1E{\"c\":3}\n");
      controller.close();
    },
  });
  const objects = source
    .pipeThrough(new TextToEventTransformStream({ multiple: "json-seq", errorToEvent: true }))
    .pipeThrough(new EventToObjectTransformStream({ multiple: true }));
  await expect(Array.fromAsync(objects)).resolves.toEqual([{ a: 1 }, { c: 3 }]);
});
