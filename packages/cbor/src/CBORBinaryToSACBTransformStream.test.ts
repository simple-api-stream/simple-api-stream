import { describe, expect, it } from "vitest";
import {
  CBORBinaryToSACBEventWritableStream,
  CBORBinaryToSACBParser,
  CBORBinaryToSACBParserError,
  CBORBinaryToSACBTransformStream,
  CBORSimpleValue,
  SACBToObjectTransformStream,
} from "./index.js";

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/\s+/g, "");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesStream(bytes: Uint8Array, chunkSize = bytes.byteLength || 1): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (let i = 0; i < bytes.byteLength; i += chunkSize) {
        controller.enqueue(bytes.subarray(i, i + chunkSize));
      }
      controller.close();
    },
  });
}

async function decodeCBOR<T = unknown>(
  hexOrBytes: string | Uint8Array,
  options?: {
    chunkSize?: number
    parser?: ConstructorParameters<typeof CBORBinaryToSACBTransformStream>[0]
    object?: ConstructorParameters<typeof SACBToObjectTransformStream>[0]
  },
): Promise<T[]> {
  const bytes = typeof hexOrBytes === "string" ? hexToBytes(hexOrBytes) : hexOrBytes;
  const stream = bytesStream(bytes, options?.chunkSize)
    .pipeThrough(new CBORBinaryToSACBTransformStream(options?.parser))
    .pipeThrough(new SACBToObjectTransformStream<T>(options?.object));
  return Array.fromAsync(stream);
}

describe("CBORBinaryToSACBParser & CBORBinaryToSACBTransformStream", () => {
  it("parses RFC 8949 test vectors across all major types with 1-byte chunking", async () => {
    expect(await decodeCBOR("00", { chunkSize: 1 })).toEqual([0]);
    expect(await decodeCBOR("17", { chunkSize: 1 })).toEqual([23]);
    expect(await decodeCBOR("1818", { chunkSize: 1 })).toEqual([24]);
    expect(await decodeCBOR("1903e8", { chunkSize: 1 })).toEqual([1000]);
    expect(await decodeCBOR("1a000f4240", { chunkSize: 1 })).toEqual([1000000]);
    expect(await decodeCBOR("1b000000e8d4a51000", { chunkSize: 1 })).toEqual([1000000000000]);
    expect(await decodeCBOR("1bffffffffffffffff", { chunkSize: 1 })).toEqual([18446744073709551615n]);

    expect(await decodeCBOR("20", { chunkSize: 1 })).toEqual([-1]);
    expect(await decodeCBOR("3863", { chunkSize: 1 })).toEqual([-100]);
    expect(await decodeCBOR("3903e7", { chunkSize: 1 })).toEqual([-1000]);
    expect(await decodeCBOR("3b001fffffffffffff", { chunkSize: 1 })).toEqual([-9007199254740992n]);
    expect(await decodeCBOR("3bffffffffffffffff", { chunkSize: 1 })).toEqual([-18446744073709551616n]);
    expect(await decodeCBOR("3b0000000000000009", { chunkSize: 1 })).toEqual([-10]);

    expect(await decodeCBOR("4401020304", { chunkSize: 1 })).toEqual([new Uint8Array([1, 2, 3, 4])]);
    expect(await decodeCBOR("5b0000000000000002aabb", { chunkSize: 1 })).toEqual([new Uint8Array([0xaa, 0xbb])]);
    expect(await decodeCBOR("5f42010243030405ff", { chunkSize: 1 })).toEqual([new Uint8Array([1, 2, 3, 4, 5])]);

    expect(await decodeCBOR("60", { chunkSize: 1 })).toEqual([""]);
    expect(await decodeCBOR("6449455446", { chunkSize: 1 })).toEqual(["IETF"]);
    expect(await decodeCBOR("7f657374726561646d696e67ff", { chunkSize: 1 })).toEqual(["streaming"]);

    expect(await decodeCBOR("80", { chunkSize: 1 })).toEqual([[]]);
    expect(await decodeCBOR("8301820203820405", { chunkSize: 1 })).toEqual([[1, [2, 3], [4, 5]]]);
    expect(await decodeCBOR("9f018202039f0405ffff", { chunkSize: 1 })).toEqual([[1, [2, 3], [4, 5]]]);

    expect(await decodeCBOR("a0", { chunkSize: 1 })).toEqual([{}]);
    expect(await decodeCBOR("a26161016162820203", { chunkSize: 1 })).toEqual([{ a: 1, b: [2, 3] }]);
    expect(await decodeCBOR("bf61610161629f0203ffff", { chunkSize: 1 })).toEqual([{ a: 1, b: [2, 3] }]);
    const [nonStrMap] = await decodeCBOR<Map<unknown, unknown>>("a201020304", { chunkSize: 1 });
    expect(nonStrMap).toBeInstanceOf(Map);
    expect(nonStrMap.get(1)).toBe(2);
    expect(nonStrMap.get(3)).toBe(4);

    const [d0] = await decodeCBOR<Date>("c074323031332d30332d32315432303a30343a30305a", { chunkSize: 1 });
    expect(d0).toBeInstanceOf(Date);
    expect(d0.toISOString()).toBe("2013-03-21T20:04:00.000Z");

    const [d1] = await decodeCBOR<Date>("c11a514b67b0", { chunkSize: 1 });
    expect(d1).toBeInstanceOf(Date);
    expect(d1.getTime()).toBe(1363896240000);

    expect(await decodeCBOR("c249010000000000000000", { chunkSize: 1 })).toEqual([18446744073709551616n]);
    expect(await decodeCBOR("c349010000000000000000", { chunkSize: 1 })).toEqual([-18446744073709551617n]);

    expect(await decodeCBOR("f4", { chunkSize: 1 })).toEqual([false]);
    expect(await decodeCBOR("f5", { chunkSize: 1 })).toEqual([true]);
    expect(await decodeCBOR("f6", { chunkSize: 1 })).toEqual([null]);
    expect(await decodeCBOR("f7", { chunkSize: 1 })).toEqual([undefined]);
    expect(await decodeCBOR("f0", { chunkSize: 1 })).toEqual([new CBORSimpleValue(16)]);
    expect(await decodeCBOR("f8ff", { chunkSize: 1 })).toEqual([new CBORSimpleValue(255)]);
    expect(await decodeCBOR("f93e00", { chunkSize: 1 })).toEqual([1.5]);
    expect(await decodeCBOR("fa47c35000", { chunkSize: 1 })).toEqual([100000]);
    expect(await decodeCBOR("fb3ff199999999999a", { chunkSize: 1 })).toEqual([1.1]);
  });

  it("supports multiple (CBOR sequences), skipDocument, status, and WritableStream", async () => {
    const seq = hexToBytes("010203");
    const ts = new CBORBinaryToSACBTransformStream({ multiple: true });
    const evs = await Array.fromAsync(bytesStream(seq, 1).pipeThrough(ts));
    expect(evs.filter(e => e.name === "startDocument")).toHaveLength(3);
    expect(evs.filter(e => e.name === "endDocument")).toHaveLength(3);
    expect(ts.status).toEqual({ state: "ended", offset: 3, depth: 0, documentCount: 3 });

    expect(await decodeCBOR(new Uint8Array(0), { parser: { multiple: true } })).toEqual([]);

    const noDoc = await Array.fromAsync(
      bytesStream(hexToBytes("01")).pipeThrough(new CBORBinaryToSACBTransformStream({ skipDocument: true })),
    );
    expect(noDoc.map(e => e.name)).toEqual(["value"]);

    const seen: string[] = [];
    const ws = new CBORBinaryToSACBEventWritableStream({
      onStartDocument: () => seen.push("startDoc"),
      onValue: e => seen.push(`val:${String(e.value)}`),
      onEndDocument: () => seen.push("endDoc"),
    });
    const writer = ws.getWriter();
    await writer.write(new Uint8Array(0));
    await writer.write(hexToBytes("05"));
    await writer.close();
    expect(seen).toEqual(["startDoc", "val:5", "endDoc"]);
    expect(ws.status.state).toBe("ended");

    // Debug lifecycle hooks (onParseBefore / onParseAfter / onParseLoopBefore / onParseLoopAfter)
    const hooks: string[] = [];
    await Array.fromAsync(
      bytesStream(hexToBytes("820102")).pipeThrough(
        new CBORBinaryToSACBTransformStream({
          handler: {
            onParseBefore: () => hooks.push("before"),
            onParseLoopBefore: () => hooks.push("loopBefore"),
            onParseLoopAfter: () => hooks.push("loopAfter"),
            onParseAfter: () => hooks.push("after"),
          },
        }),
      ),
    );
    expect(hooks[0]).toBe("before");
    expect(hooks[hooks.length - 1]).toBe("after");
    expect(hooks.filter(h => h === "loopBefore")).toHaveLength(3);
    expect(hooks.filter(h => h === "loopAfter")).toHaveLength(3);
  });

  it("reports errors properly and supports errorToEvent", async () => {
    const cases: [string, string][] = [
      ["", "Empty CBOR input"],
      ["0102", "Unexpected trailing bytes"],
      ["18", "truncated item"],
      ["8201", "unclosed container"],
      ["c0", "dangling tag"],
      ["ff", "Unexpected break stop code at top level"],
      ["c0ff", "Unexpected break stop code after CBOR tag"],
      ["81ff", "Unexpected break stop code in definite-length container"],
      ["bf6161ff", "Unexpected break stop code in definite-length container"],
      ["5f01ff", "Invalid chunk inside indefinite-length string"],
      ["7f7fff", "Invalid chunk inside indefinite-length string"],
      ["7f62c328ff", "Invalid UTF-8 in indefinite-length text string"],
      ["62c328", "Invalid UTF-8 in text string"],
      ["1f", "Indefinite length not allowed"],
      ["3f", "Indefinite length not allowed"],
      ["df", "Indefinite length not allowed"],
      ["1c", "Invalid CBOR additional information"],
      ["fc", "Invalid CBOR additional information"],
      ["f810", "Invalid 1-byte CBOR simple value"],
      ["5bffffffffffffffff", "CBOR length exceeds MAX_SAFE_INTEGER"],
    ];

    for (const [hex, msg] of cases) {
      await expect(decodeCBOR(hex)).rejects.toThrow(msg);
    }

    await expect(decodeCBOR("81818100", { parser: { maxDepth: 2 } })).rejects.toThrow("Maximum CBOR nesting depth");

    const evs = await Array.fromAsync(
      bytesStream(hexToBytes("ff")).pipeThrough(new CBORBinaryToSACBTransformStream({ errorToEvent: true })),
    );
    expect(evs.some(e => e.name === "error")).toBe(true);

    const p = new CBORBinaryToSACBParser();
    expect(() => p.enqueue(hexToBytes("ff"))).toThrow(CBORBinaryToSACBParserError);
    p.enqueue(hexToBytes("01"));
    p.flush();
    expect(p.status.state).toBe("error");

    let caught: unknown;
    const ws = new CBORBinaryToSACBEventWritableStream({
      onError: (err) => { caught = err; },
    });
    await expect(bytesStream(hexToBytes("ff")).pipeTo(ws)).rejects.toThrow(CBORBinaryToSACBParserError);
    expect(caught).toBeInstanceOf(CBORBinaryToSACBParserError);

    // WritableStream abort callback
    let abortedReason: unknown;
    const abortWs = new CBORBinaryToSACBEventWritableStream({
      onError: (err) => { abortedReason = err; },
    });
    const abortErr = new Error("aborted");
    await abortWs.abort(abortErr);
    expect(abortedReason).toBe(abortErr);
  });
});
