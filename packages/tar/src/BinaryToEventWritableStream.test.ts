import { describe, expect, it } from "vitest";
import { BinaryToEventWritableStream } from "./BinaryToEventWritableStream.js";
import { EventToBinaryTransformStream } from "./EventToBinaryTransformStream.js";
import { ResolveToEventReadableStream } from "./ResolveToEventReadableStream.js";
import { readAllBytes } from "./utils.js";

const dec = new TextDecoder();

describe("BinaryToEventWritableStream (tar)", () => {
  it("invokes handler callbacks and auto-drains unread entry bodies", async () => {
    const tarStream = new ResolveToEventReadableStream((r) => {
      r.startDocument();
      r.file("skip.txt", "ignored content");
      r.file("read.txt", "hello");
      r.endDocument();
    }).pipeThrough(new EventToBinaryTransformStream());

    const log: string[] = [];
    await tarStream.pipeTo(
      new BinaryToEventWritableStream({
        onStartDocument: (e) => {
          log.push(`start:${e.kind}`);
        },
        onEntry: async (e) => {
          if (e.header.name === "read.txt") {
            log.push(`entry:${e.header.name}=${dec.decode(await readAllBytes(e.body))}`);
          }
          else {
            log.push(`skip:${e.header.name}`);
          }
        },
        onEndDocument: () => {
          log.push("end");
        },
      }),
    );

    expect(log).toEqual(["start:tar", "skip:skip.txt", "entry:read.txt=hello", "end"]);
  });

  it("reports parse errors to onError and handles abort", async () => {
    const errors: unknown[] = [];
    const badStream = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(new Uint8Array(100)); // truncated header
        c.close();
      },
    });
    await expect(
      badStream.pipeTo(new BinaryToEventWritableStream({ onError: e => errors.push(e) })),
    ).rejects.toThrow();
    expect(errors).toHaveLength(1);

    const ws = new BinaryToEventWritableStream({});
    await ws.abort(new Error("aborted"));
  });
});
