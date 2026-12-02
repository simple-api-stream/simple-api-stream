import { describe, expect, expectTypeOf, it } from "vitest";
import { ResponseStreamError } from "@simple-api-stream/core";
import * as eventsNamespace from "./event/index.js";
import {
  EventToTextTransformStream,
  ResolveToEventReadableStream,
  TextToEventTransformStream,
  TextToEventWritableStream,
  parseResponse,
  type StreamEvent,
  type SSEMessage,
} from "./index.js";

function fromIterable<T>(items: Iterable<T>): ReadableStream<T> {
  return new ReadableStream<T>({
    start(controller) {
      for (const item of items) controller.enqueue(item);
      controller.close();
    },
  });
}

describe("@simple-api-stream/sse", () => {
  it("parses chunked SSE streams with BOM, multiline data, event, id, retry, comments, and mixed line endings", async () => {
    const chunks = [
      "",
      "\uFEFF: keep-alive\r",
      "\nevent: update\rid: 42\r\nretry: 3000\ndata: line1\n",
      "data:  line2\nunknown: ignored\nid: bad\0id\nretry: nope\ndata\n\n",
      "data:second\r\r",
      "data: trailing-no-blank-line",
    ];

    const events = await Array.fromAsync(
      fromIterable(chunks).pipeThrough(new TextToEventTransformStream({ comments: true })),
    );

    expect(events).toEqual([
      { name: "startDocument", kind: "sse" },
      { name: "comment", comment: " keep-alive" },
      { name: "message", event: "update", id: "42", retry: 3000, data: "line1\n line2\n" },
      { name: "message", id: "42", data: "second" },
      { name: "endDocument" },
    ]);
    expect(events[0]).toBeInstanceOf(eventsNamespace.StartDocumentEvent);
    expect(events[1]).toBeInstanceOf(eventsNamespace.CommentEvent);
    expect(events[2]).toBeInstanceOf(eventsNamespace.SSEMessageEvent);
    expect(events[2]).toBeInstanceOf(eventsNamespace.SSEEvent);
    expect(events[4]).toBeInstanceOf(eventsNamespace.EndDocumentEvent);
    expectTypeOf(events).toEqualTypeOf<StreamEvent[]>();
  });

  it("supports skipDocument, stripBom: false, comments: false, and flushIncomplete: true", async () => {
    const events = await Array.fromAsync(
      fromIterable([": ignored\n\ndata: final"])
        .pipeThrough(new TextToEventTransformStream({
          skipDocument: true,
          stripBom: false,
          comments: false,
          flushIncomplete: true,
        })),
    );
    expect(events).toEqual([
      { name: "message", data: "final" },
    ]);

    // Empty stream emits nothing
    expect(await Array.fromAsync(fromIterable([]).pipeThrough(new TextToEventTransformStream()))).toEqual([]);
  });

  it("serializes SSE events back to text/event-stream and round-trips", async () => {
    const input = ": hello\nevent: ping\nid: 1\nretry: 1000\ndata: a\ndata: b\n\ndata: c\n\n";
    const expected = ": hello\nevent: ping\nid: 1\nretry: 1000\ndata: a\ndata: b\n\nid: 1\ndata: c\n\n";
    const serialized = (await Array.fromAsync(
      fromIterable([input])
        .pipeThrough(new TextToEventTransformStream({ comments: true }))
        .pipeThrough(new EventToTextTransformStream({ comments: true })),
    )).join("");
    expect(serialized).toBe(expected);

    // Comments omitted by default + custom lineBreak
    const withoutComments = (await Array.fromAsync(
      fromIterable([": skip\ndata: x\n\n"])
        .pipeThrough(new TextToEventTransformStream({ comments: true }))
        .pipeThrough(new EventToTextTransformStream({ lineBreak: "\r\n" })),
    )).join("");
    expect(withoutComments).toBe("data: x\r\n\r\n");
  });

  it("parses Fetch Responses with parseResponse and supports mapMessage + skip", async () => {
    const body = ": ping\ndata: first\n\nevent: delta\nid: 7\nretry: 500\ndata: {\"text\":\"hi\"}\n\ndata: [DONE]\n\n";
    const res = new Response(body, {
      headers: { "content-type": "text/event-stream; charset=utf-8" },
    });

    const messages = parseResponse(res, { parser: { comments: true } });
    expectTypeOf(messages).toEqualTypeOf<ReadableStream<SSEMessage>>();
    expect(await Array.fromAsync(messages)).toEqual([
      { data: "first" },
      { event: "delta", id: "7", retry: 500, data: "{\"text\":\"hi\"}" },
      { id: "7", data: "[DONE]" },
    ]);

    const mapped = parseResponse(
      new Response(body, { headers: { "content-type": "text/event-stream" } }),
      {
        mapMessage: (msg, { skip }) => {
          if (msg.data === "[DONE]" || msg.data === "first") return skip;
          return JSON.parse(msg.data) as { text: string };
        },
      },
    );
    expectTypeOf(mapped).toEqualTypeOf<ReadableStream<{ text: string }>>();
    expect(await Array.fromAsync(mapped)).toEqual([{ text: "hi" }]);

    // Rejects wrong Content-Type by default
    expect(() => parseResponse(
      new Response("data: x\n\n", { headers: { "content-type": "text/plain" } }),
    )).toThrow(ResponseStreamError);
  });

  it("dispatches all SSEHandler callbacks via TextToEventWritableStream and handles abort", async () => {
    const seen: string[] = [];
    await fromIterable([": ping\n", "event: update\ndata: hello\n\n"]).pipeTo(
      new TextToEventWritableStream(
        {
          onStartDocument: e => void seen.push(e.name),
          onComment: e => void seen.push(`${e.name}:${e.comment}`),
          onMessage: e => void seen.push(`${e.name}:${e.event}:${e.data}`),
          onEndDocument: e => void seen.push(e.name),
        },
        { comments: true },
      ),
    );
    expect(seen).toEqual(["startDocument", "comment: ping", "message:update:hello", "endDocument"]);

    const ws = new TextToEventWritableStream({});
    await ws.abort(new Error("aborted"));
  });

  it("builds SSE streams via ResolveToEventReadableStream (callback, using, cancel, errors)", async () => {
    const sseText = (await Array.fromAsync(
      new ResolveToEventReadableStream((r) => {
        r.startDocument();
        r.comment("hello");
        r.message("plain");
        r.message({ event: "custom", id: "1", data: "payload", retry: 3000 });
        r.endDocument();
        r.close();
        r.close();
      }).pipeThrough(new EventToTextTransformStream({ comments: true })),
    )).join("");

    expect(sseText).toContain(":hello\n");
    expect(sseText).toContain("data: plain\n\n");
    expect(sseText).toContain("event: custom\n");

    let textStream!: ReadableStream<string>;
    {
      using builder = new ResolveToEventReadableStream();
      textStream = builder.pipeThrough(new EventToTextTransformStream());
      builder.message("via-using");
    }
    expect((await Array.fromAsync(textStream)).join("")).toBe("data: via-using\n\n");

    const errStream = new ResolveToEventReadableStream(() => {
      throw new Error("sse-boom");
    });
    await expect(Array.fromAsync(errStream)).rejects.toThrow("sse-boom");

    let rejectFn!: (err: Error) => void;
    const cancelStream = new ResolveToEventReadableStream(() => new Promise<void>((_, reject) => {
      rejectFn = reject;
    }));
    await cancelStream.cancel();
    rejectFn(new Error("ignored"));
    await Promise.resolve();
  });
});
