import { describe, expect, it } from "vitest";
import { EventToBinaryTransformStream } from "./EventToBinaryTransformStream.js";
import { ResolveToEventReadableStream } from "./ResolveToEventReadableStream.js";
import type { SAUEventInterface } from "./event-interface/index.js";

const dec = new TextDecoder();

function concat(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

describe("ResolveToEventReadableStream", () => {
  it("emits events via callback and via imperative using syntax", async () => {
    const cbStream = new ResolveToEventReadableStream((r) => {
      r.startDocument();
      r.entry("name", "Alice Smith");
      r.entry("flag");
      r.entry("empty", "");
      r.endDocument();
    });
    const serialized = dec.decode(
      concat(await Array.fromAsync(cbStream.pipeThrough(new EventToBinaryTransformStream()))),
    );
    expect(serialized).toBe("name=Alice+Smith&flag&empty=");

    let eventsPromise!: Promise<SAUEventInterface[]>;
    {
      using stream = new ResolveToEventReadableStream();
      eventsPromise = Array.fromAsync(stream);
      stream.startDocument();
      stream.entry("k", "v");
      stream.endDocument();
      stream.close();
    }
    expect(await eventsPromise).toEqual([
      { name: "startDocument", kind: "urlencoded" },
      { name: "entry", key: "k", value: "v", hasValue: true },
      { name: "endDocument" },
    ]);
  });

  it("propagates resolver errors and handles cancel", async () => {
    const failing = new ResolveToEventReadableStream(() => {
      throw new Error("resolver failure");
    });
    await expect(Array.fromAsync(failing)).rejects.toThrow("resolver failure");

    const cancelled = new ResolveToEventReadableStream(async () => {
      await new Promise(resolve => setTimeout(resolve, 10));
      throw new Error("ignored after cancel");
    });
    await cancelled.cancel();
    await new Promise(resolve => setTimeout(resolve, 20));
  });
});
