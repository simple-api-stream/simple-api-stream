import { describe, expect, it } from "vitest";
import { ResponseStreamError } from "@simple-api-stream/core";
import {
  BinaryToEventParser,
  BinaryToEventParserError,
  BinaryToEventTransformStream,
  BinaryToEventWritableStream,
  EventToBinaryTransformStream,
  EventToObjectTransformStream,
  ObjectToEventTransformStream,
  PROTOBUF_DOCUMENT_KIND,
  PROTOBUF_WIRE_TYPE,
  ResolveToEventReadableStream,
  decodePackedFixed32,
  decodePackedFixed64,
  decodePackedVarints,
  decodeZigZag32,
  decodeZigZag64,
  doubleToFixed64,
  encodeVarint,
  encodeZigZag32,
  encodeZigZag64,
  fixed32ToFloat,
  fixed32ToInt32,
  fixed32ToUint32,
  fixed64ToBigInt64,
  fixed64ToBigUint64,
  fixed64ToDouble,
  floatToFixed32,
  int32ToFixed32,
  int64ToFixed64,
  parseResponse,
  uint32ToFixed32,
  uint64ToFixed64,
  varintToInt32,
  varintToInt64,
  type EventHandler,
  type ProtobufMessage,
  type StreamEvent,
} from "./index.js";

function streamFromBytes(bytes: Uint8Array, chunkSize = bytes.length): ReadableStream<Uint8Array<ArrayBuffer>> {
  let offset = 0;
  return new ReadableStream<Uint8Array<ArrayBuffer>>({
    pull(controller) {
      if (offset >= bytes.length) {
        controller.close();
        return;
      }
      const end = Math.min(offset + chunkSize, bytes.length);
      const slice = new Uint8Array(new ArrayBuffer(end - offset));
      slice.set(bytes.subarray(offset, end));
      offset = end;
      controller.enqueue(slice);
    },
  });
}

async function readAllBytes(stream: ReadableStream<Uint8Array>): Promise<Uint8Array<ArrayBuffer>> {
  const chunks: Uint8Array[] = [];
  let total = 0;
  for await (const c of stream) {
    chunks.push(c);
    total += c.byteLength;
  }
  const out = new Uint8Array(new ArrayBuffer(total));
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.byteLength;
  }
  return out;
}

describe("@simple-api-stream/protobuf wire helpers", () => {
  it("encodes and decodes varints, ZigZag, signed ints, fixed32/fixed64, and packed fields", () => {
    expect(Array.from(encodeVarint(0))).toEqual([0]);
    expect(Array.from(encodeVarint(150))).toEqual([0x96, 0x01]);
    expect(Array.from(encodeVarint(-1n))).toHaveLength(10);
    expect(() => encodeVarint(1n << 64n)).toThrow(/out of 64-bit range/);

    expect(decodeZigZag32(encodeZigZag32(0))).toBe(0);
    expect(decodeZigZag32(encodeZigZag32(-1))).toBe(-1);
    expect(decodeZigZag32(encodeZigZag32(2147483647))).toBe(2147483647);
    expect(decodeZigZag32(encodeZigZag32(-2147483648))).toBe(-2147483648);
    expect(decodeZigZag32(BigInt(encodeZigZag32(-42)))).toBe(-42);

    expect(decodeZigZag64(encodeZigZag64(0n))).toBe(0n);
    expect(decodeZigZag64(encodeZigZag64(-1n))).toBe(-1n);
    expect(decodeZigZag64(encodeZigZag64(-9007199254740993n))).toBe(-9007199254740993n);

    expect(varintToInt32(0xffffffffffffffffn)).toBe(-1);
    expect(varintToInt64(0xffffffffffffffffn)).toBe(-1n);

    expect(fixed32ToUint32(uint32ToFixed32(0xdeadbeef))).toBe(0xdeadbeef);
    expect(fixed32ToInt32(int32ToFixed32(-123456))).toBe(-123456);
    expect(fixed32ToFloat(floatToFixed32(1.5))).toBe(1.5);
    expect(() => fixed32ToUint32(new Uint8Array(2))).toThrow(/Expected 4 bytes/);
    expect(() => fixed32ToInt32(new Uint8Array(2))).toThrow(/Expected 4 bytes/);
    expect(() => fixed32ToFloat(new Uint8Array(2))).toThrow(/Expected 4 bytes/);

    expect(fixed64ToBigUint64(uint64ToFixed64(0x123456789abcdef0n))).toBe(0x123456789abcdef0n);
    expect(fixed64ToBigInt64(int64ToFixed64(-9007199254740993n))).toBe(-9007199254740993n);
    expect(fixed64ToDouble(doubleToFixed64(3.141592653589793))).toBe(3.141592653589793);
    expect(() => fixed64ToBigUint64(new Uint8Array(4))).toThrow(/Expected 8 bytes/);
    expect(() => fixed64ToBigInt64(new Uint8Array(4))).toThrow(/Expected 8 bytes/);
    expect(() => fixed64ToDouble(new Uint8Array(4))).toThrow(/Expected 8 bytes/);

    // Packed repeated helpers
    const packedVarints = new Uint8Array([0x01, 0x96, 0x01, 0x00]);
    expect(decodePackedVarints(packedVarints)).toEqual([1n, 150n, 0n]);
    expect(() => decodePackedVarints(new Uint8Array([0x80]))).toThrow(/Truncated varint/);
    expect(() => decodePackedVarints(new Uint8Array(11).fill(0x80))).toThrow(/Varint overflow/);

    const packedF32 = new Uint8Array(8);
    packedF32.set(uint32ToFixed32(10), 0);
    packedF32.set(uint32ToFixed32(20), 4);
    expect(decodePackedFixed32(packedF32).map(fixed32ToUint32)).toEqual([10, 20]);
    expect(() => decodePackedFixed32(new Uint8Array(5))).toThrow(/Invalid packed fixed32/);

    const packedF64 = new Uint8Array(16);
    packedF64.set(doubleToFixed64(1.25), 0);
    packedF64.set(doubleToFixed64(2.5), 8);
    expect(decodePackedFixed64(packedF64).map(fixed64ToDouble)).toEqual([1.25, 2.5]);
    expect(() => decodePackedFixed64(new Uint8Array(7))).toThrow(/Invalid packed fixed64/);
  });
});

describe("Protobuf wire-format streaming, round-trip, delimited streams, and parseResponse", () => {
  const sampleMessage: ProtobufMessage = {
    fields: [
      { fieldNumber: 1, wireType: PROTOBUF_WIRE_TYPE.VARINT, value: 150n },
      { fieldNumber: 2, wireType: PROTOBUF_WIRE_TYPE.LEN, value: new TextEncoder().encode("testing") },
      { fieldNumber: 3, wireType: PROTOBUF_WIRE_TYPE.I64, value: doubleToFixed64(3.14) },
      { fieldNumber: 4, wireType: PROTOBUF_WIRE_TYPE.I32, value: floatToFixed32(2.5) },
      {
        fieldNumber: 5,
        wireType: PROTOBUF_WIRE_TYPE.SGROUP,
        fields: [
          { fieldNumber: 6, wireType: PROTOBUF_WIRE_TYPE.VARINT, value: 42n },
        ],
      },
      { fieldNumber: 7, wireType: PROTOBUF_WIRE_TYPE.LEN, value: new TextEncoder().encode("x".repeat(5000)) },
    ],
  };

  it("round-trips all wire types through Object -> Event -> Binary -> Event -> Object with 1-byte chunks", async () => {
    const src = new ReadableStream<ProtobufMessage>({
      start(c) {
        c.enqueue(sampleMessage);
        c.close();
      },
    });

    const bytes = await readAllBytes(
      src
        .pipeThrough(new ObjectToEventTransformStream())
        .pipeThrough(new EventToBinaryTransformStream()),
    );

    const decoded: ProtobufMessage[] = [];
    for await (const msg of streamFromBytes(bytes, 1)
      .pipeThrough(new BinaryToEventTransformStream())
      .pipeThrough(new EventToObjectTransformStream())) {
      decoded.push(msg);
    }

    expect(decoded).toEqual([sampleMessage]);
  });

  it("streams length-delimited multi-message Protobuf streams and parseResponse", async () => {
    const messages: ProtobufMessage[] = [
      { fields: [{ fieldNumber: 1, wireType: PROTOBUF_WIRE_TYPE.VARINT, value: 1n }] },
      { fields: [] }, // 0-length delimited message
      {
        fields: [
          { fieldNumber: 2, wireType: PROTOBUF_WIRE_TYPE.LEN, value: new TextEncoder().encode("hello") },
          { fieldNumber: 3, wireType: PROTOBUF_WIRE_TYPE.I32, value: uint32ToFixed32(99) },
        ],
      },
    ];

    const src = new ReadableStream<ProtobufMessage>({
      start(c) {
        for (const m of messages) c.enqueue(m);
        c.close();
      },
    });

    const delimitedBytes = await readAllBytes(
      src
        .pipeThrough(new ObjectToEventTransformStream())
        .pipeThrough(new EventToBinaryTransformStream({ delimited: true })),
    );

    const res = new Response(streamFromBytes(delimitedBytes, 3), {
      headers: { "Content-Type": "application/protobuf" },
    });
    const decoded: ProtobufMessage[] = [];
    for await (const msg of parseResponse(res, { parser: { delimited: true } })) {
      decoded.push(msg);
    }
    expect(decoded).toEqual(messages);

    // Works with Request and +protobuf Content-Type
    const req = new Request("https://example.com/rpc", {
      method: "POST",
      headers: { "Content-Type": "application/vnd.acme+protobuf" },
      body: delimitedBytes,
    });
    const reqDecoded: ProtobufMessage[] = [];
    for await (const msg of parseResponse(req, { parser: { delimited: true } })) {
      reqDecoded.push(msg);
    }
    expect(reqDecoded).toEqual(messages);

    // Rejects non-protobuf / missing Content-Type
    expect(() => parseResponse(new Response(delimitedBytes, { headers: { "Content-Type": "application/json" } })))
      .toThrow(ResponseStreamError);
    expect(() => parseResponse(new Response(delimitedBytes)))
      .toThrow(ResponseStreamError);
  });

  it("dispatches all SAPBHandler callbacks via BinaryToEventWritableStream", async () => {
    const src = new ReadableStream<ProtobufMessage>({
      start(c) {
        c.enqueue(sampleMessage);
        c.close();
      },
    });
    const bytes = await readAllBytes(
      src
        .pipeThrough(new ObjectToEventTransformStream())
        .pipeThrough(new EventToBinaryTransformStream()),
    );

    const seen = new Set<string>();
    const handler: EventHandler = {
      onStartDocument: (e) => {
        expect(e.kind).toBe(PROTOBUF_DOCUMENT_KIND);
        seen.add(e.name);
      },
      onEndDocument: e => seen.add(e.name),
      onStartMessage: e => seen.add(e.name),
      onEndMessage: e => seen.add(e.name),
      onFieldVarint: e => seen.add(e.name),
      onFieldFixed64: e => seen.add(e.name),
      onFieldLengthDelimited: e => seen.add(e.name),
      onFieldFixed32: e => seen.add(e.name),
      onStartGroup: e => seen.add(e.name),
      onEndGroup: e => seen.add(e.name),
    };

    await streamFromBytes(bytes, 7).pipeTo(new BinaryToEventWritableStream(handler));
    expect(seen.size).toBe(10);
  });

  it("supports ResolveToEventReadableStream (callback, using, cancel, errors)", async () => {
    const bytes = await readAllBytes(
      new ResolveToEventReadableStream((r) => {
        r.startDocument();
        r.startMessage();
        r.fieldVarint(1, 10);
        r.fieldVarint(2, 20n);
        r.fieldFixed64(3, uint64ToFixed64(30n));
        r.fieldLengthDelimited(4, "abc");
        r.fieldLengthDelimited(5, new Uint8Array([1, 2]));
        r.fieldFixed32(6, uint32ToFixed32(40));
        r.startGroup(7);
        r.fieldVarint(8, 50);
        r.endGroup(7);
        r.endMessage();
        r.endDocument();
        r.close();
        r.close();
      }).pipeThrough(new EventToBinaryTransformStream()),
    );

    const decoded: ProtobufMessage[] = [];
    for await (const msg of streamFromBytes(bytes)
      .pipeThrough(new BinaryToEventTransformStream())
      .pipeThrough(new EventToObjectTransformStream())) {
      decoded.push(msg);
    }
    expect(decoded[0].fields).toHaveLength(7);

    // Imperative `using`
    let out!: ReadableStream<Uint8Array<ArrayBuffer>>;
    {
      using builder = new ResolveToEventReadableStream();
      out = builder.pipeThrough(new EventToBinaryTransformStream());
      builder.startMessage();
      builder.fieldVarint(1, 99);
      builder.endMessage();
    }
    const decoded2: ProtobufMessage[] = [];
    for await (const msg of out
      .pipeThrough(new BinaryToEventTransformStream())
      .pipeThrough(new EventToObjectTransformStream())) {
      decoded2.push(msg);
    }
    expect(decoded2).toEqual([{
      fields: [{ fieldNumber: 1, wireType: PROTOBUF_WIRE_TYPE.VARINT, value: 99n }],
    }]);

    // Callback error & cancel before error
    const errStream = new ResolveToEventReadableStream(() => {
      throw new Error("pb-boom");
    });
    await expect(async () => {
      for await (const _e of errStream) {
        // drain
      }
    }).rejects.toThrow("pb-boom");

    let rejectFn!: (e: Error) => void;
    const cancelStream = new ResolveToEventReadableStream(() => new Promise<void>((_, reject) => {
      rejectFn = reject;
    }));
    await cancelStream.cancel();
    rejectFn(new Error("ignored"));
    await Promise.resolve();
  });
});

describe("Protobuf parser, serializer, and object error validation", () => {
  const parseRaw = (bytes: Uint8Array, options?: { delimited?: boolean, maxGroupDepth?: number }): StreamEvent[] => {
    const events: StreamEvent[] = [];
    const parser = new BinaryToEventParser(e => events.push(e), options);
    parser.write(new Uint8Array(0));
    parser.write(bytes);
    parser.end();
    return events;
  };

  it("handles empty message and rejects malformed wire-format inputs", () => {
    // Empty single message is valid in Protobuf
    expect(parseRaw(new Uint8Array(0)).map(e => e.name)).toEqual([
      "startDocument",
      "startMessage",
      "endMessage",
      "endDocument",
    ]);

    // Empty delimited stream is valid (0 messages)
    expect(parseRaw(new Uint8Array(0), { delimited: true })).toEqual([]);

    // Delimited message ending with a group (triggers #checkDelimitedBoundary at tag state)
    expect(parseRaw(new Uint8Array([0x02, 0x0b, 0x0c]), { delimited: true }).map(e => e.name)).toEqual([
      "startDocument",
      "startMessage",
      "startGroup",
      "endGroup",
      "endMessage",
      "endDocument",
    ]);

    // Large single chunk (> 4096 bytes) followed by an incomplete trailing field triggers buffer compaction
    const bigPayload = new Uint8Array(5000);
    bigPayload[0] = 0x0a; // field 1, LEN
    const lenPrefix = encodeVarint(4990);
    bigPayload.set(lenPrefix, 1);
    const trailingPos = 1 + lenPrefix.byteLength + 4990;
    bigPayload[trailingPos] = 0x10; // field 2, VARINT
    bigPayload[trailingPos + 1] = 0x80; // incomplete varint byte left unconsumed -> triggers #compact()
    const compactParser = new BinaryToEventParser(() => {});
    compactParser.write(bigPayload.subarray(0, trailingPos + 2));
    compactParser.write(new Uint8Array([0x01]));
    compactParser.end();

    // Truncated single & delimited streams
    expect(() => parseRaw(new Uint8Array([0x08]))).toThrow(BinaryToEventParserError);
    expect(() => parseRaw(new Uint8Array([0x02, 0x08]), { delimited: true })).toThrow(/delimited/);

    // Varint > 10 bytes
    expect(() => parseRaw(new Uint8Array(11).fill(0x80))).toThrow(/exceeds 10 bytes/);

    // Invalid field number 0
    expect(() => parseRaw(new Uint8Array([0x00]))).toThrow(/Invalid Protobuf field number/);

    // Unsupported wire types 6 and 7
    expect(() => parseRaw(new Uint8Array([0x0e]))).toThrow(/Unsupported Protobuf wire type/);

    // Mismatched endGroup & unclosed group
    expect(() => parseRaw(new Uint8Array([0x0c]))).toThrow(/Mismatched Protobuf endGroup/);
    expect(() => parseRaw(new Uint8Array([0x0b]))).toThrow(/Unclosed Protobuf group/);
    expect(() => parseRaw(new Uint8Array([0x01, 0x0b]), { delimited: true })).toThrow(/Unclosed Protobuf group/);

    // Max group depth exceeded
    expect(() => parseRaw(new Uint8Array([0x0b, 0x13, 0x14, 0x0c]), { maxGroupDepth: 1 }))
      .toThrow(/Maximum Protobuf group depth/);

    // Delimited length overflow (unsafe integer)
    const hugeVarint = encodeVarint(0x7fffffffffffffffn);
    expect(() => parseRaw(hugeVarint, { delimited: true })).toThrow(/Invalid delimited message length/);

    // LEN size overflow (unsafe integer)
    const hugeLen = new Uint8Array(1 + hugeVarint.byteLength);
    hugeLen[0] = 0x0a; // field 1, LEN
    hugeLen.set(hugeVarint, 1);
    expect(() => parseRaw(hugeLen)).toThrow(/Invalid Protobuf length-delimited size/);

    // Field exceeding delimited message boundary (tag or value overflows declared length)
    expect(() => parseRaw(new Uint8Array([0x01, 0x08, 0x01]), { delimited: true }))
      .toThrow(/exceeds delimited message boundary/);
    expect(() => parseRaw(new Uint8Array([0x01, 0x80, 0x01]), { delimited: true }))
      .toThrow(/exceeds delimited message boundary/);
  });

  it("validates serializer field numbers and fixed widths, plus EventToObjectTransformStream edge guards", async () => {
    const run = async (events: StreamEvent[]): Promise<void> => {
      const s = new ReadableStream<StreamEvent>({
        start(c) {
          for (const e of events) c.enqueue(e);
          c.close();
        },
      }).pipeThrough(new EventToBinaryTransformStream());
      for await (const _chunk of s) {
        // drain
      }
    };

    await expect(run([{ name: "fieldVarint", fieldNumber: 0, value: 1n }]))
      .rejects.toThrow(/Invalid Protobuf field number/);
    await expect(run([{ name: "fieldFixed64", fieldNumber: 1, value: new Uint8Array(new ArrayBuffer(4)) }]))
      .rejects.toThrow(/Invalid fixed64 byte length/);
    await expect(run([{ name: "fieldFixed32", fieldNumber: 1, value: new Uint8Array(new ArrayBuffer(2)) }]))
      .rejects.toThrow(/Invalid fixed32 byte length/);

    // EventToObjectTransformStream defensive guards (fields without startMessage, orphan endGroup, empty endMessage)
    const edgeStream = new ReadableStream<StreamEvent>({
      start(c) {
        c.enqueue({ name: "endGroup", fieldNumber: 1 });
        c.enqueue({ name: "endMessage" });
        c.enqueue({ name: "fieldVarint", fieldNumber: 1, value: 7n });
        c.enqueue({ name: "endMessage" });
        c.close();
      },
    }).pipeThrough(new EventToObjectTransformStream());

    const msgs: ProtobufMessage[] = [];
    for await (const m of edgeStream) msgs.push(m);
    expect(msgs).toEqual([
      { fields: [] },
      { fields: [{ fieldNumber: 1, wireType: PROTOBUF_WIRE_TYPE.VARINT, value: 7n }] },
    ]);
  });
});
