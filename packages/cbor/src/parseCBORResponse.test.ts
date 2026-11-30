import { describe, expect, it } from "vitest";
import { ResponseStreamError } from "@simple-api-stream/core";
import {
  CBORBinaryToSACBTransformStream,
  ObjectToSACBTransformStream,
  SACBToCBORBinaryTransformStream,
  parseCBORResponse,
  streams,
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
      .pipeThrough(new ObjectToSACBTransformStream())
      .pipeThrough(new SACBToCBORBinaryTransformStream()),
  );
  return concatBytes(chunks);
}

describe("parseCBORResponse", () => {
  it("validates Content-Type and auto-detects cbor-seq", async () => {
    const single = await encodeToBytes([{ ok: true }]);
    const res = new Response(single, { headers: { "content-type": "application/cbor" } });
    expect(await Array.fromAsync(parseCBORResponse(res))).toEqual([{ ok: true }]);

    const plusCbor = new Response(single, { headers: { "content-type": "application/vnd.example+cbor" } });
    expect(await Array.fromAsync(parseCBORResponse(plusCbor))).toEqual([{ ok: true }]);

    const seqBytes = concatBytes([await encodeToBytes([1]), await encodeToBytes([2])]);
    const seqRes = new Response(seqBytes, { headers: { "content-type": "application/cbor-seq" } });
    expect(await Array.fromAsync(parseCBORResponse(seqRes))).toEqual([1, 2]);

    const badRes = new Response(single, { headers: { "content-type": "application/json" } });
    expect(() => parseCBORResponse(badRes)).toThrow(ResponseStreamError);
    const missingCt = new Response(single);
    expect(() => parseCBORResponse(missingCt)).toThrow(ResponseStreamError);

    expect(streams.CBORBinaryToSACBTransformStream).toBe(CBORBinaryToSACBTransformStream);
  });
});
