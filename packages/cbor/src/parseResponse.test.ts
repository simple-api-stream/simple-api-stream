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
  it("validates Content-Type and auto-detects cbor-seq", async () => {
    const single = await encodeToBytes([{ ok: true }]);
    const res = new Response(single, { headers: { "content-type": "application/cbor" } });
    expect(await Array.fromAsync(parseResponse(res))).toEqual([{ ok: true }]);

    const plusCbor = new Response(single, { headers: { "content-type": "application/vnd.example+cbor" } });
    expect(await Array.fromAsync(parseResponse(plusCbor))).toEqual([{ ok: true }]);

    const seqBytes = concatBytes([await encodeToBytes([1]), await encodeToBytes([2])]);
    const seqRes = new Response(seqBytes, { headers: { "content-type": "application/cbor-seq" } });
    expect(await Array.fromAsync(parseResponse(seqRes))).toEqual([1, 2]);

    const badRes = new Response(single, { headers: { "content-type": "application/json" } });
    expect(() => parseResponse(badRes)).toThrow(ResponseStreamError);
    const missingCt = new Response(single);
    expect(() => parseResponse(missingCt)).toThrow(ResponseStreamError);
  });
});
