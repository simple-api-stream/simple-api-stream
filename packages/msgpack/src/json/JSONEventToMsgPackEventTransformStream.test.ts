import { describe, expect, it } from "vitest";
import {
  TextToEventTransformStream,
  EventToTextTransformStream,
  type StreamEvent as JSONStreamEvent,
} from "@simple-api-stream/json";
import {
  BinaryToEventTransformStream,
  EventToBinaryTransformStream,
} from "../index.js";
import {
  JSONEventToMsgPackEventTransformStream,
  MsgPackEventToJSONEventTransformStream,
} from "./index.js";

describe("JSONEventToMsgPackEventTransformStream", () => {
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
        .pipeThrough(new TextToEventTransformStream())
        .pipeThrough(new JSONEventToMsgPackEventTransformStream())
        .pipeThrough(new EventToBinaryTransformStream())
        .pipeThrough(new BinaryToEventTransformStream())
        .pipeThrough(new MsgPackEventToJSONEventTransformStream())
        .pipeThrough(new EventToTextTransformStream()),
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
      new ReadableStream<JSONStreamEvent>({
        start(c) {
          c.enqueue({ name: "startDocument", kind: "json" });
          c.enqueue({ name: "comment", comment: "ignored" });
          c.enqueue({ name: "value", type: "number", value: 10 });
          c.enqueue({ name: "error", error: new Error("err") });
          c.enqueue({ name: "endDocument" });
          c.close();
        },
      }).pipeThrough(new JSONEventToMsgPackEventTransformStream({ makeDocument: false })),
    );
    expect(evs.map(e => e.name)).toEqual(["value", "error"]);
  });
});
