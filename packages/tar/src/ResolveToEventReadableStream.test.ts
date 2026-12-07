import { describe, expect, it } from "vitest";
import { ResolveToEventReadableStream } from "./ResolveToEventReadableStream.js";
import type { TarEventInterface } from "./event-interface/index.js";

describe("ResolveToEventReadableStream (tar)", () => {
  it("supports callback style and imperative using syntax with helper methods", async () => {
    const cbEvents = await Array.fromAsync(
      new ResolveToEventReadableStream((r) => {
        r.startDocument();
        r.directory("src/");
        r.file("src/a.txt", "hello");
        r.symlink("src/link", "a.txt");
        r.endDocument();
      }),
    );
    expect(cbEvents.map(e => e.name)).toEqual(["startDocument", "entry", "entry", "entry", "endDocument"]);

    let eventsPromise!: Promise<TarEventInterface[]>;
    {
      using stream = new ResolveToEventReadableStream();
      eventsPromise = Array.fromAsync(stream);
      stream.startDocument();
      stream.entry({ name: "x.txt", body: "1" });
      stream.endDocument();
      stream.close();
    }
    const impEvents = await eventsPromise;
    expect(impEvents.map(e => e.name)).toEqual(["startDocument", "entry", "endDocument"]);
  });

  it("propagates resolver errors and handles cancel", async () => {
    const failing = new ResolveToEventReadableStream(() => {
      throw new Error("resolver boom");
    });
    await expect(Array.fromAsync(failing)).rejects.toThrow("resolver boom");

    const cancelled = new ResolveToEventReadableStream(async () => {
      await new Promise(resolve => setTimeout(resolve, 10));
      throw new Error("ignored after cancel");
    });
    await cancelled.cancel();
    await new Promise(resolve => setTimeout(resolve, 20));
  });
});
