import { describe, expect, it } from "vitest";
import {
  MsgPackBinaryToSAMPEventWritableStream,
  MsgPackBinaryToSAMPParser,
  MsgPackBinaryToSAMPParserError,
  MsgPackBinaryToSAMPTransformStream,
  MsgPackExtValue,
  SAMPToObjectTransformStream,
} from "./index.js";

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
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

async function decodeMsgPack<T = unknown>(
  hexOrBytes: string | Uint8Array,
  options?: {
    chunkSize?: number
    parser?: ConstructorParameters<typeof MsgPackBinaryToSAMPTransformStream>[0]
    object?: ConstructorParameters<typeof SAMPToObjectTransformStream>[0]
  },
): Promise<T[]> {
  const bytes = typeof hexOrBytes === "string" ? hexToBytes(hexOrBytes) : hexOrBytes;
  const stream = bytesStream(bytes, options?.chunkSize)
    .pipeThrough(new MsgPackBinaryToSAMPTransformStream(options?.parser))
    .pipeThrough(new SAMPToObjectTransformStream<T>(options?.object));
  return Array.fromAsync(stream);
}

describe("MsgPackBinaryToSAMPParser & MsgPackBinaryToSAMPTransformStream", () => {
  it("parses all MessagePack format families with 1-byte chunking", async () => {
    expect(await decodeMsgPack("c0", { chunkSize: 1 })).toEqual([null]);
    expect(await decodeMsgPack("c2", { chunkSize: 1 })).toEqual([false]);
    expect(await decodeMsgPack("c3", { chunkSize: 1 })).toEqual([true]);

    expect(await decodeMsgPack("00", { chunkSize: 1 })).toEqual([0]);
    expect(await decodeMsgPack("7f", { chunkSize: 1 })).toEqual([127]);
    expect(await decodeMsgPack("e0", { chunkSize: 1 })).toEqual([-32]);
    expect(await decodeMsgPack("ff", { chunkSize: 1 })).toEqual([-1]);
    expect(await decodeMsgPack("ccff", { chunkSize: 1 })).toEqual([255]);
    expect(await decodeMsgPack("cd03e8", { chunkSize: 1 })).toEqual([1000]);
    expect(await decodeMsgPack("ce000186a0", { chunkSize: 1 })).toEqual([100000]);
    expect(await decodeMsgPack("cf000000000000000a", { chunkSize: 1 })).toEqual([10]);
    expect(await decodeMsgPack("cfffffffffffffffff", { chunkSize: 1 })).toEqual([0xffffffffffffffffn]);
    expect(await decodeMsgPack("d080", { chunkSize: 1 })).toEqual([-128]);
    expect(await decodeMsgPack("d18000", { chunkSize: 1 })).toEqual([-32768]);
    expect(await decodeMsgPack("d280000000", { chunkSize: 1 })).toEqual([-2147483648]);
    expect(await decodeMsgPack("d3fffffffffffffff6", { chunkSize: 1 })).toEqual([-10]);
    expect(await decodeMsgPack("d38000000000000000", { chunkSize: 1 })).toEqual([-0x8000000000000000n]);

    expect(await decodeMsgPack("ca3fc00000", { chunkSize: 1 })).toEqual([1.5]);
    expect(await decodeMsgPack("cb3ff199999999999a", { chunkSize: 1 })).toEqual([1.1]);

    expect(await decodeMsgPack("a0", { chunkSize: 1 })).toEqual([""]);
    expect(await decodeMsgPack("a568656c6c6f", { chunkSize: 1 })).toEqual(["hello"]);
    expect(await decodeMsgPack("d9026869", { chunkSize: 1 })).toEqual(["hi"]);
    expect(await decodeMsgPack("da00026869", { chunkSize: 1 })).toEqual(["hi"]);
    expect(await decodeMsgPack("db000000026869", { chunkSize: 1 })).toEqual(["hi"]);

    expect(await decodeMsgPack("c402aabb", { chunkSize: 1 })).toEqual([new Uint8Array([0xaa, 0xbb])]);
    expect(await decodeMsgPack("c50002aabb", { chunkSize: 1 })).toEqual([new Uint8Array([0xaa, 0xbb])]);
    expect(await decodeMsgPack("c600000002aabb", { chunkSize: 1 })).toEqual([new Uint8Array([0xaa, 0xbb])]);

    expect(await decodeMsgPack("d405aa", { chunkSize: 1 })).toEqual([new MsgPackExtValue(5, new Uint8Array([0xaa]))]);
    expect(await decodeMsgPack("d505aabb", { chunkSize: 1 })).toEqual([new MsgPackExtValue(5, new Uint8Array([0xaa, 0xbb]))]);
    expect(await decodeMsgPack("d60501020304", { chunkSize: 1 })).toEqual([new MsgPackExtValue(5, new Uint8Array([1, 2, 3, 4]))]);
    expect(await decodeMsgPack("d7050102030405060708", { chunkSize: 1 })).toEqual([new MsgPackExtValue(5, new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]))]);
    expect(await decodeMsgPack("d8050102030405060708090a0b0c0d0e0f10", { chunkSize: 1 })).toEqual([
      new MsgPackExtValue(5, new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16])),
    ]);
    expect(await decodeMsgPack("c70205aabb", { chunkSize: 1 })).toEqual([new MsgPackExtValue(5, new Uint8Array([0xaa, 0xbb]))]);
    expect(await decodeMsgPack("c8000205aabb", { chunkSize: 1 })).toEqual([new MsgPackExtValue(5, new Uint8Array([0xaa, 0xbb]))]);
    expect(await decodeMsgPack("c90000000205aabb", { chunkSize: 1 })).toEqual([new MsgPackExtValue(5, new Uint8Array([0xaa, 0xbb]))]);

    expect(await decodeMsgPack("90", { chunkSize: 1 })).toEqual([[]]);
    expect(await decodeMsgPack("920102", { chunkSize: 1 })).toEqual([[1, 2]]);
    expect(await decodeMsgPack("dc000105", { chunkSize: 1 })).toEqual([[5]]);
    expect(await decodeMsgPack("dd0000000105", { chunkSize: 1 })).toEqual([[5]]);

    expect(await decodeMsgPack("80", { chunkSize: 1 })).toEqual([{}]);
    expect(await decodeMsgPack("81a16101", { chunkSize: 1 })).toEqual([{ a: 1 }]);
    expect(await decodeMsgPack("de0001a16101", { chunkSize: 1 })).toEqual([{ a: 1 }]);
    expect(await decodeMsgPack("df00000001a16101", { chunkSize: 1 })).toEqual([{ a: 1 }]);
    const [m] = await decodeMsgPack<Map<unknown, unknown>>("810102", { chunkSize: 1 });
    expect(m).toBeInstanceOf(Map);
    expect(m.get(1)).toBe(2);
  });

  it("supports multiple messages, skipDocument, status, WritableStream, and error handling", async () => {
    const seq = hexToBytes("010203");
    const ts = new MsgPackBinaryToSAMPTransformStream({ multiple: true });
    const evs = await Array.fromAsync(bytesStream(seq, 1).pipeThrough(ts));
    expect(evs.filter(e => e.name === "startDocument")).toHaveLength(3);
    expect(evs.filter(e => e.name === "endDocument")).toHaveLength(3);
    expect(ts.status).toEqual({ state: "ended", offset: 3, depth: 0, documentCount: 3 });

    expect(await decodeMsgPack(new Uint8Array(0), { parser: { multiple: true } })).toEqual([]);

    const noDoc = await Array.fromAsync(
      bytesStream(hexToBytes("01")).pipeThrough(new MsgPackBinaryToSAMPTransformStream({ skipDocument: true })),
    );
    expect(noDoc.map(e => e.name)).toEqual(["value"]);

    const seen: string[] = [];
    const ws = new MsgPackBinaryToSAMPEventWritableStream({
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

    const partial = await Array.fromAsync(
      new ReadableStream<Uint8Array>({
        start(c) {
          c.enqueue(hexToBytes("01cc"));
          c.enqueue(hexToBytes("ff"));
          c.close();
        },
      })
        .pipeThrough(new MsgPackBinaryToSAMPTransformStream({ multiple: true }))
        .pipeThrough(new SAMPToObjectTransformStream()),
    );
    expect(partial).toEqual([1, 255]);

    const errorCases: [string, string][] = [
      ["", "Empty MessagePack input"],
      ["0102", "Unexpected trailing bytes"],
      ["c1", "0xc1"],
      ["cc", "truncated item"],
      ["9201", "unclosed container"],
      ["a2c328", "Invalid UTF-8"],
    ];
    for (const [hex, msg] of errorCases) {
      await expect(decodeMsgPack(hex)).rejects.toThrow(msg);
    }

    await expect(decodeMsgPack("91919100", { parser: { maxDepth: 2 } })).rejects.toThrow("Maximum MessagePack nesting depth");

    const errEvs = await Array.fromAsync(
      bytesStream(hexToBytes("c1")).pipeThrough(new MsgPackBinaryToSAMPTransformStream({ errorToEvent: true })),
    );
    expect(errEvs.some(e => e.name === "error")).toBe(true);

    const p = new MsgPackBinaryToSAMPParser();
    expect(() => p.enqueue(hexToBytes("c1"))).toThrow(MsgPackBinaryToSAMPParserError);
    p.enqueue(hexToBytes("01"));
    p.flush();
    expect(p.status.state).toBe("error");

    let caught: unknown;
    const errWs = new MsgPackBinaryToSAMPEventWritableStream({
      onError: (err) => { caught = err; },
    });
    await expect(bytesStream(hexToBytes("c1")).pipeTo(errWs)).rejects.toThrow(MsgPackBinaryToSAMPParserError);
    expect(caught).toBeInstanceOf(MsgPackBinaryToSAMPParserError);

    // WritableStream abort callback
    let abortedReason: unknown;
    const abortWs = new MsgPackBinaryToSAMPEventWritableStream({
      onError: (err) => { abortedReason = err; },
    });
    const abortErr = new Error("aborted");
    await abortWs.abort(abortErr);
    expect(abortedReason).toBe(abortErr);

    // Debug lifecycle hooks (onParseBefore / onParseAfter / onParseLoopBefore / onParseLoopAfter)
    const hooks: string[] = [];
    await Array.fromAsync(
      bytesStream(hexToBytes("920102")).pipeThrough(
        new MsgPackBinaryToSAMPTransformStream({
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
});
