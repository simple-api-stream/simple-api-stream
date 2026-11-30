import { describe, expect, it } from "vitest";
import {
  JSONTextToSAJTransformStream,
  SAJToJSONTextTransformStream,
  events as jsonEvents,
} from "@simple-api-stream/json";
import {
  MsgPackBinaryToSAMPTransformStream,
  SAMPToMsgPackBinaryTransformStream,
} from "../index.js";
import {
  SAJToSAMPTransformStream,
  SAMPToSAJTransformStream,
} from "./index.js";

describe("SAJToSAMPTransformStream", () => {
  it("streams JSON -> SAJ -> SAMP -> MessagePack -> SAMP -> SAJ -> JSON round-trip", async () => {
    const jsonText = `{"a":1,"b":2.5,"c":-0,"d":"hello","e":[true,false,null]}`;
    const src = new ReadableStream({
      start(c) {
        c.enqueue(jsonText);
        c.close();
      },
    });

    const out = await Array.fromAsync(
      src
        .pipeThrough(new JSONTextToSAJTransformStream())
        .pipeThrough(new SAJToSAMPTransformStream())
        .pipeThrough(new SAMPToMsgPackBinaryTransformStream())
        .pipeThrough(new MsgPackBinaryToSAMPTransformStream())
        .pipeThrough(new SAMPToSAJTransformStream())
        .pipeThrough(new SAJToJSONTextTransformStream()),
    );

    expect(JSON.parse(out.join(""))).toEqual({
      a: 1,
      b: 2.5,
      c: 0,
      d: "hello",
      e: [true, false, null],
    });
  });

  it("handles JSONC comments, errors, and makeDocument: false", async () => {
    const evs = await Array.fromAsync(
      new ReadableStream({
        start(c) {
          c.enqueue(new jsonEvents.StartDocumentEvent());
          c.enqueue(new jsonEvents.CommentEvent("ignored"));
          c.enqueue(new jsonEvents.ValueNumberEvent("number", 10));
          c.enqueue(new jsonEvents.ErrorEvent(new Error("err")));
          c.enqueue(new jsonEvents.EndDocumentEvent());
          c.close();
        },
      }).pipeThrough(new SAJToSAMPTransformStream({ makeDocument: false })),
    );
    expect(evs.map(e => e.name)).toEqual(["value", "error"]);
  });
});
