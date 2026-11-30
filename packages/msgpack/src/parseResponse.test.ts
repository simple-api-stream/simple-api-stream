import { describe, expect, it } from "vitest";
import { ResponseStreamError } from "@simple-api-stream/core";
import {
  ObjectToEventTransformStream,
  EventToBinaryTransformStream,
  parseResponse,
} from "./index.js";
import { concatBytes } from "./utils/index.js";

async function encodeToBytes(values: unknown[]): Promise<Uint8Array<ArrayBuffer>> {
  const chunks = await Array.fromAsync(
    new ReadableStream({
      start(c) {
        for (const v of values) c.enqueue(v);
        c.close();
      },
    })
      .pipeThrough(new ObjectToEventTransformStream())
      .pipeThrough(new EventToBinaryTransformStream()),
  );
  return concatBytes(chunks);
}

describe("parseResponse", () => {
  it("validates Content-Type and streams reconstructed values", async () => {
    const payload = await encodeToBytes([{ ok: true }]);
    for (const ct of ["application/msgpack", "application/vnd.msgpack", "application/x-msgpack", "application/vnd.example+msgpack"]) {
      const res = new Response(payload, { headers: { "content-type": ct } });
      expect(await Array.fromAsync(parseResponse(res))).toEqual([{ ok: true }]);
    }

    expect(() => parseResponse(new Response(payload, { headers: { "content-type": "application/json" } }))).toThrow(ResponseStreamError);
    expect(() => parseResponse(new Response(payload))).toThrow(ResponseStreamError);
  });
});
