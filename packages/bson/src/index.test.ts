import { describe, expect, it } from "vitest";
import { ResponseStreamError } from "@simple-api-stream/core";
import * as json from "@simple-api-stream/json";
import {
  BSONBinary,
  BSONCode,
  BSONDBPointer,
  BSONDecimal128,
  BSONMaxKey,
  BSONMinKey,
  BSONObjectId,
  BSONRegExp,
  BSONSymbol,
  BSONTimestamp,
  BSON_BINARY_SUBTYPE,
  BSON_DOCUMENT_KIND,
  BSON_TYPE,
  BinaryToEventParser,
  BinaryToEventParserError,
  BinaryToEventTransformStream,
  BinaryToEventWritableStream,
  EventToBinaryTransformStream,
  EventToObjectTransformStream,
  ObjectToEventTransformStream,
  ResolveToEventReadableStream,
  parseResponse,
  type EventHandler,
  type StreamEvent,
} from "./index.js";
import {
  BSONEventToJSONEventTransformStream,
  JSONEventToBSONEventTransformStream,
} from "./json/index.js";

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

async function encodeDocs(
  docs: Record<string, unknown>[],
  options?: { ignoreUndefined?: boolean },
): Promise<Uint8Array<ArrayBuffer>> {
  const src = new ReadableStream<Record<string, unknown>>({
    start(c) {
      for (const d of docs) c.enqueue(d);
      c.close();
    },
  });
  const chunks: Uint8Array[] = [];
  let total = 0;
  for await (const chunk of src
    .pipeThrough(new ObjectToEventTransformStream(options))
    .pipeThrough(new EventToBinaryTransformStream())) {
    chunks.push(chunk);
    total += chunk.byteLength;
  }
  const out = new Uint8Array(new ArrayBuffer(total));
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.byteLength;
  }
  return out;
}

describe("@simple-api-stream/bson value wrappers", () => {
  it("validates and formats BSONObjectId, BSONBinary, BSONTimestamp, BSONRegExp, BSONCode, BSONSymbol, BSONDBPointer", () => {
    const oidHex = "507f1f77bcf86cd799439011";
    const oid = new BSONObjectId(oidHex);
    expect(oid.toHexString()).toBe(oidHex);
    expect(oid.toString()).toBe(oidHex);
    expect(new BSONObjectId(oid.bytes).toHexString()).toBe(oidHex);
    expect(() => new BSONObjectId("short")).toThrow(/Invalid BSON ObjectId hex/);
    expect(() => new BSONObjectId(new Uint8Array(5))).toThrow(/Invalid BSON ObjectId byte length/);

    const bin = new BSONBinary(new Uint8Array([1, 2, 3]));
    expect(bin.subtype).toBe(BSON_BINARY_SUBTYPE.GENERIC);
    expect(Array.from(bin.bytes)).toEqual([1, 2, 3]);
    expect(() => new BSONBinary(new Uint8Array(), -1)).toThrow(/Invalid BSON Binary subtype/);
    expect(() => new BSONBinary(new Uint8Array(), 256)).toThrow(/Invalid BSON Binary subtype/);

    const ts = new BSONTimestamp(1700000000, 42);
    expect(ts.t).toBe(1700000000);
    expect(ts.i).toBe(42);
    expect(() => new BSONTimestamp(-1, 0)).toThrow(/Invalid BSON Timestamp t/);
    expect(() => new BSONTimestamp(0, 0x100000000)).toThrow(/Invalid BSON Timestamp i/);

    const re = new BSONRegExp("abc", "mi");
    expect(re.options).toBe("im");
    expect(re.toRegExp().flags).toBe("im");
    expect(new BSONRegExp("xyz").options).toBe("");

    const code1 = new BSONCode("return 1;");
    expect(code1.scope).toBeUndefined();
    const code2 = new BSONCode("return x;", { x: 1 });
    expect(code2.scope).toEqual({ x: 1 });

    expect(new BSONSymbol("sym").value).toBe("sym");
    const dbp = new BSONDBPointer("db.col", oid);
    expect(dbp.namespace).toBe("db.col");
    expect(dbp.oid).toBe(oid);
  });

  it("encodes and decodes BSONDecimal128 (BID)", () => {
    expect(BSONDecimal128.fromString("0").toString()).toBe("0");
    expect(BSONDecimal128.fromString("-0.00").toString()).toBe("-0.00");
    expect(BSONDecimal128.fromString("123.456").toString()).toBe("123.456");
    expect(BSONDecimal128.fromString("-0.00012").toString()).toBe("-0.00012");
    expect(BSONDecimal128.fromString(".5").toString()).toBe("0.5");
    expect(BSONDecimal128.fromString("1.23E+20").toString()).toBe("1.23E+20");
    expect(BSONDecimal128.fromString("1E-10").toString()).toBe("1E-10");
    expect(BSONDecimal128.fromString("1234567890123456789012345678901234").toString())
      .toBe("1234567890123456789012345678901234");
    expect(BSONDecimal128.fromString("0E-7000").toString()).toBe("0E-6176");
    expect(BSONDecimal128.fromString("0E+7000").toString()).toBe("0E+6111");
    expect(BSONDecimal128.fromString("1E+6115").toString()).toBe("1.0000E+6115");
    expect(BSONDecimal128.fromString("10000E-6180").toString()).toBe("1E-6176");

    expect(BSONDecimal128.fromString("NaN").toString()).toBe("NaN");
    expect(BSONDecimal128.fromString("Infinity").toString()).toBe("Infinity");
    expect(BSONDecimal128.fromString("-Infinity").toString()).toBe("-Infinity");

    // Non-canonical significand (> 10^34 - 1) & 11xxx combination bits decode as 0
    const nonCanon1 = new Uint8Array(16);
    new DataView(nonCanon1.buffer).setBigUint64(8, 0x6000000000000000n, true); // 11000 comb
    expect(new BSONDecimal128(nonCanon1).toString()).toBe("0E-6176");

    const nonCanon2 = new Uint8Array(16);
    new DataView(nonCanon2.buffer).setBigUint64(0, 0xffffffffffffffffn, true);
    new DataView(nonCanon2.buffer).setBigUint64(8, 0x3041ffffffffffffn, true); // coeff > max
    expect(new BSONDecimal128(nonCanon2).toString()).toBe("0");

    expect(() => new BSONDecimal128(new Uint8Array(8))).toThrow(/Invalid BSON Decimal128 byte length/);
    expect(() => BSONDecimal128.fromString("not-a-number")).toThrow(/Invalid BSON Decimal128 string/);
    expect(() => BSONDecimal128.fromString("1E+9999")).toThrow(/out of range/);
  });
});

describe("BSON round-trip: all BSON 1.1 types, streaming chunks, and multiple documents", () => {
  const oid = new BSONObjectId("507f1f77bcf86cd799439011");
  const fullDoc: Record<string, unknown> = {
    doubleVal: 3.14,
    negZero: -0,
    str: "こんにちは BSON",
    nested: { ok: true, arr: [1, "two", null, [3, 4]] },
    binGeneric: new Uint8Array([0xde, 0xad, 0xbe, 0xef]),
    binUuid: new BSONBinary(new Uint8Array(16).fill(0xab), BSON_BINARY_SUBTYPE.UUID),
    undef: undefined,
    oid,
    boolT: true,
    boolF: false,
    date: new Date("2026-12-02T00:00:00.000Z"),
    nil: null,
    re: /foo\d+/gi,
    bsonRe: new BSONRegExp("bar", "im"),
    dbp: new BSONDBPointer("test.items", oid),
    js: new BSONCode("function() { return 1; }"),
    sym: new BSONSymbol("legacySym"),
    cws: new BSONCode("function() { return x; }", { x: 42 }),
    i32: 123456,
    ts: new BSONTimestamp(1700000000, 7),
    i64: 9007199254740993n,
    dec: BSONDecimal128.fromString("99.95"),
    min: new BSONMinKey(),
    max: new BSONMaxKey(),
  };

  it("round-trips all BSON 1.1 types even with 1-byte chunks", async () => {
    const bsonBytes = await encodeDocs([fullDoc], { ignoreUndefined: false });

    const decoded: Record<string, unknown>[] = [];
    for await (const doc of streamFromBytes(bsonBytes, 1)
      .pipeThrough(new BinaryToEventTransformStream())
      .pipeThrough(new EventToObjectTransformStream({ promoteBinary: true, promoteRegExp: false }))) {
      decoded.push(doc);
    }

    expect(decoded).toHaveLength(1);
    const d = decoded[0];
    expect(d.doubleVal).toBe(3.14);
    expect(Object.is(d.negZero, -0)).toBe(true);
    expect(d.str).toBe("こんにちは BSON");
    expect(d.nested).toEqual({ ok: true, arr: [1, "two", null, [3, 4]] });
    expect(Array.from(d.binGeneric as Uint8Array)).toEqual([0xde, 0xad, 0xbe, 0xef]);
    expect((d.binUuid as BSONBinary).subtype).toBe(BSON_BINARY_SUBTYPE.UUID);
    expect("undef" in d).toBe(true);
    expect(d.undef).toBeUndefined();
    expect((d.oid as BSONObjectId).toHexString()).toBe("507f1f77bcf86cd799439011");
    expect(d.boolT).toBe(true);
    expect(d.boolF).toBe(false);
    expect((d.date as Date).toISOString()).toBe("2026-12-02T00:00:00.000Z");
    expect(d.nil).toBeNull();
    expect((d.re as BSONRegExp).pattern).toBe("foo\\d+");
    expect((d.re as BSONRegExp).options).toBe("gi");
    expect((d.dbp as BSONDBPointer).namespace).toBe("test.items");
    expect((d.js as BSONCode).code).toBe("function() { return 1; }");
    expect((d.sym as BSONSymbol).value).toBe("legacySym");
    expect((d.cws as BSONCode).code).toBe("function() { return x; }");
    expect((d.cws as BSONCode).scope).toEqual({ x: 42 });
    expect(d.i32).toBe(123456);
    expect((d.ts as BSONTimestamp).t).toBe(1700000000);
    expect((d.ts as BSONTimestamp).i).toBe(7);
    expect(d.i64).toBe(9007199254740993n);
    expect((d.dec as BSONDecimal128).toString()).toBe("99.95");
    expect(d.min).toBeInstanceOf(BSONMinKey);
    expect(d.max).toBeInstanceOf(BSONMaxKey);

    // Also verify default promoteRegExp: true & promoteBinary: false
    const decodedDefault: Record<string, unknown>[] = [];
    for await (const doc of streamFromBytes(bsonBytes)
      .pipeThrough(new BinaryToEventTransformStream())
      .pipeThrough(new EventToObjectTransformStream())) {
      decodedDefault.push(doc);
    }
    expect(decodedDefault[0].re).toBeInstanceOf(RegExp);
    expect(decodedDefault[0].binGeneric).toBeInstanceOf(BSONBinary);
  });

  it("streams concatenated multi-document .bson dumps via multiple: true and parseResponse", async () => {
    const multiBytes = await encodeDocs([
      { id: 1, name: "alpha", skipped: undefined },
      { id: 2, name: "beta", extra: "x".repeat(5000) },
      { id: 3, name: "gamma" },
    ]);

    const res = new Response(streamFromBytes(multiBytes, 13), {
      headers: { "Content-Type": "application/bson" },
    });
    const docs: Record<string, unknown>[] = [];
    for await (const doc of parseResponse(res, { parser: { multiple: true } })) {
      docs.push(doc);
    }
    expect(docs).toEqual([
      { id: 1, name: "alpha" },
      { id: 2, name: "beta", extra: "x".repeat(5000) },
      { id: 3, name: "gamma" },
    ]);

    // Also works with Request and +bson media type
    const req = new Request("https://example.com/upload", {
      method: "POST",
      headers: { "Content-Type": "application/vnd.test+bson" },
      body: await encodeDocs([{ ok: true }]),
    });
    const reqDocs: Record<string, unknown>[] = [];
    for await (const doc of parseResponse(req)) {
      reqDocs.push(doc);
    }
    expect(reqDocs).toEqual([{ ok: true }]);

    // Rejects non-BSON Content-Type
    expect(() => parseResponse(new Response(multiBytes, { headers: { "Content-Type": "application/json" } })))
      .toThrow(ResponseStreamError);
    expect(() => parseResponse(new Response(multiBytes)))
      .toThrow(ResponseStreamError);

    // EventToObjectTransformStream with multiple: false only emits first document
    const firstOnly: Record<string, unknown>[] = [];
    for await (const doc of streamFromBytes(multiBytes)
      .pipeThrough(new BinaryToEventTransformStream({ multiple: true }))
      .pipeThrough(new EventToObjectTransformStream({ multiple: false }))) {
      firstOnly.push(doc);
    }
    expect(firstOnly).toHaveLength(1);
    expect(firstOnly[0].id).toBe(1);
  });

  it("dispatches all SABHandler callbacks via BinaryToEventWritableStream", async () => {
    const bsonBytes = await encodeDocs([fullDoc], { ignoreUndefined: false });
    const seen = new Set<string>();
    const handler: EventHandler = {
      onStartDocument: (e) => {
        expect(e.kind).toBe(BSON_DOCUMENT_KIND);
        seen.add(e.name);
      },
      onEndDocument: e => seen.add(e.name),
      onStartMap: e => seen.add(e.name),
      onEndMap: e => seen.add(e.name),
      onStartArray: e => seen.add(e.name),
      onEndArray: e => seen.add(e.name),
      onKey: e => seen.add(e.name),
      onValueDouble: e => seen.add(e.name),
      onValueString: e => seen.add(e.name),
      onValueBinary: e => seen.add(e.name),
      onValueUndefined: e => seen.add(e.name),
      onValueObjectId: e => seen.add(e.name),
      onValueBoolean: e => seen.add(e.name),
      onValueDateTime: e => seen.add(e.name),
      onValueNull: e => seen.add(e.name),
      onValueRegExp: e => seen.add(e.name),
      onValueDBPointer: e => seen.add(e.name),
      onValueJavaScript: e => seen.add(e.name),
      onValueSymbol: e => seen.add(e.name),
      onStartCodeWithScope: e => seen.add(e.name),
      onEndCodeWithScope: e => seen.add(e.name),
      onValueInt32: e => seen.add(e.name),
      onValueTimestamp: e => seen.add(e.name),
      onValueInt64: e => seen.add(e.name),
      onValueDecimal128: e => seen.add(e.name),
      onValueMinKey: e => seen.add(e.name),
      onValueMaxKey: e => seen.add(e.name),
    };

    await streamFromBytes(bsonBytes, 17).pipeTo(new BinaryToEventWritableStream(handler));
    expect(seen.size).toBe(27);
  });

  it("supports Map objects and ObjectToEventTransformStream error checks", async () => {
    const topMap = new Map<string, unknown>([
      ["a", 1],
      ["skip", undefined],
      ["nested", new Map<string, unknown>([["b", "hi"], ["skip2", undefined]])],
    ]);
    const bytes = await encodeDocs([topMap as unknown as Record<string, unknown>]);
    const docs: Record<string, unknown>[] = [];
    for await (const d of streamFromBytes(bytes)
      .pipeThrough(new BinaryToEventTransformStream())
      .pipeThrough(new EventToObjectTransformStream())) {
      docs.push(d);
    }
    expect(docs).toEqual([{ a: 1, nested: { b: "hi" } }]);

    // Top-level non-object throws
    await expect(async () => {
      const s = new ReadableStream({
        start(c) {
          c.enqueue([1, 2] as unknown);
          c.close();
        },
      }).pipeThrough(new ObjectToEventTransformStream());
      for await (const _e of s) {
        // drain
      }
    }).rejects.toThrow(/Top-level BSON value must be a document object/);

    // Unsupported property value (e.g. symbol) throws
    await expect(async () => {
      const s = new ReadableStream({
        start(c) {
          c.enqueue({ bad: Symbol("x") });
          c.close();
        },
      }).pipeThrough(new ObjectToEventTransformStream());
      for await (const _e of s) {
        // drain
      }
    }).rejects.toThrow(/Unsupported BSON value type/);
  });

  it("supports ResolveToEventReadableStream (callback, using, cancel, errors)", async () => {
    const oidBytes = new BSONObjectId("507f1f77bcf86cd799439011").bytes;
    const decBytes = BSONDecimal128.fromString("1.5").bytes;

    const bytesStream = new ResolveToEventReadableStream((r) => {
      r.startDocument();
      r.startMap();
      r.key("d");
      r.valueDouble(1.5);
      r.key("s");
      r.valueString("hi");
      r.key("b");
      r.valueBinary(new Uint8Array([9]));
      r.key("u");
      r.valueUndefined();
      r.key("o");
      r.valueObjectId(oidBytes);
      r.key("bool");
      r.valueBoolean(true);
      r.key("dt");
      r.valueDateTime(1000n);
      r.key("n");
      r.valueNull();
      r.key("re");
      r.valueRegExp("a");
      r.key("dbp");
      r.valueDBPointer("ns", oidBytes);
      r.key("js");
      r.valueJavaScript("1");
      r.key("sym");
      r.valueSymbol("s");
      r.key("cws");
      r.startCodeWithScope("x");
      r.startMap();
      r.key("x");
      r.valueInt32(2);
      r.endMap();
      r.endCodeWithScope();
      r.key("ts");
      r.valueTimestamp(1, 2);
      r.key("i64");
      r.valueInt64(3n);
      r.key("dec");
      r.valueDecimal128(decBytes);
      r.key("min");
      r.valueMinKey();
      r.key("max");
      r.valueMaxKey();
      r.key("arr");
      r.startArray();
      r.valueInt32(10);
      r.endArray();
      r.endMap();
      r.endDocument();
      r.close();
      r.close();
    }).pipeThrough(new EventToBinaryTransformStream());

    const docs: Record<string, unknown>[] = [];
    for await (const d of bytesStream
      .pipeThrough(new BinaryToEventTransformStream())
      .pipeThrough(new EventToObjectTransformStream())) {
      docs.push(d);
    }
    expect(docs[0].s).toBe("hi");
    expect(docs[0].arr).toEqual([10]);

    // Imperative `using`
    let encoded!: ReadableStream<Uint8Array<ArrayBuffer>>;
    {
      using builder = new ResolveToEventReadableStream();
      encoded = builder.pipeThrough(new EventToBinaryTransformStream());
      builder.startMap();
      builder.key("k");
      builder.valueInt32(7);
      builder.endMap();
    }
    const docs2: Record<string, unknown>[] = [];
    for await (const d of encoded
      .pipeThrough(new BinaryToEventTransformStream())
      .pipeThrough(new EventToObjectTransformStream())) {
      docs2.push(d);
    }
    expect(docs2).toEqual([{ k: 7 }]);

    // Callback error & cancel before error
    const errStream = new ResolveToEventReadableStream(() => {
      throw new Error("resolver-boom");
    });
    await expect(async () => {
      for await (const _e of errStream) {
        // drain
      }
    }).rejects.toThrow("resolver-boom");

    let rejectFn!: (e: Error) => void;
    const cancelStream = new ResolveToEventReadableStream(() => new Promise<void>((_, reject) => {
      rejectFn = reject;
    }));
    await cancelStream.cancel();
    rejectFn(new Error("ignored"));
    await Promise.resolve();
  });
});

describe("BSON parser & serializer error validation", () => {
  const parseRaw = (bytes: Uint8Array, options?: { multiple?: boolean, maxDepth?: number }): StreamEvent[] => {
    const events: StreamEvent[] = [];
    const parser = new BinaryToEventParser(e => events.push(e), options);
    parser.write(new Uint8Array(0)); // empty write no-op
    parser.write(bytes);
    parser.end();
    return events;
  };

  it("rejects malformed BSON binary inputs", () => {
    // Empty stream (multiple: false vs true)
    expect(() => parseRaw(new Uint8Array(0))).toThrow(BinaryToEventParserError);
    expect(parseRaw(new Uint8Array(0), { multiple: true })).toEqual([]);

    // Truncated stream
    expect(() => parseRaw(new Uint8Array([5, 0, 0]))).toThrow(/Unexpected end/);

    // Document size < 5
    expect(() => parseRaw(new Uint8Array([4, 0, 0, 0]))).toThrow(/Invalid BSON document size/);

    // Trailing data when multiple: false
    const twoEmpty = new Uint8Array([5, 0, 0, 0, 0, 5, 0, 0, 0, 0]);
    expect(() => parseRaw(twoEmpty)).toThrow(/Unexpected trailing data/);

    // Document size mismatch (ends early with 0x00)
    expect(() => parseRaw(new Uint8Array([6, 0, 0, 0, 0, 0]))).toThrow(/size mismatch/);

    // Missing 0x00 terminator (element tag at endOffset)
    expect(() => parseRaw(new Uint8Array([5, 0, 0, 0, 0x0a]))).toThrow(/exceeds document boundary/);

    // Nested document exceeding parent boundary
    expect(() => parseRaw(new Uint8Array([
      12,
      0,
      0,
      0,
      BSON_TYPE.DOCUMENT,
      0x61,
      0x00,
      20,
      0,
      0,
      0,
      0,
    ]))).toThrow(/exceeds parent boundary/);

    // Max depth exceeded
    expect(() => parseRaw(new Uint8Array([
      13,
      0,
      0,
      0,
      BSON_TYPE.DOCUMENT,
      0x61,
      0x00,
      5,
      0,
      0,
      0,
      0,
      0,
    ]), { maxDepth: 1 })).toThrow(/Maximum BSON nesting depth/);

    // Unsupported element type
    expect(() => parseRaw(new Uint8Array([
      8,
      0,
      0,
      0,
      0x55,
      0x61,
      0x00,
      0,
    ]))).toThrow(/Unsupported BSON element type/);

    // Invalid boolean byte
    expect(() => parseRaw(new Uint8Array([
      9,
      0,
      0,
      0,
      BSON_TYPE.BOOLEAN,
      0x61,
      0x00,
      0x02,
      0,
    ]))).toThrow(/Invalid BSON boolean byte/);

    // Invalid string length (< 1)
    expect(() => parseRaw(new Uint8Array([
      12,
      0,
      0,
      0,
      BSON_TYPE.STRING,
      0x61,
      0x00,
      0,
      0,
      0,
      0,
      0,
    ]))).toThrow(/Invalid BSON string length/);

    // String missing NUL terminator
    expect(() => parseRaw(new Uint8Array([
      13,
      0,
      0,
      0,
      BSON_TYPE.STRING,
      0x61,
      0x00,
      1,
      0,
      0,
      0,
      0x41,
      0,
    ]))).toThrow(/missing NUL terminator/);

    // Invalid binary length (< 0)
    expect(() => parseRaw(new Uint8Array([
      12,
      0,
      0,
      0,
      BSON_TYPE.BINARY,
      0x61,
      0x00,
      0xff,
      0xff,
      0xff,
      0xff,
      0,
    ]))).toThrow(/Invalid BSON binary length/);

    // Invalid DBPointer string length & missing NUL
    expect(() => parseRaw(new Uint8Array([
      12,
      0,
      0,
      0,
      BSON_TYPE.DB_POINTER,
      0x61,
      0x00,
      0,
      0,
      0,
      0,
      0,
    ]))).toThrow(/Invalid BSON DBPointer string length/);

    expect(() => parseRaw(new Uint8Array([
      13,
      0,
      0,
      0,
      BSON_TYPE.DB_POINTER,
      0x61,
      0x00,
      1,
      0,
      0,
      0,
      0x41,
      0,
    ]))).toThrow(/DBPointer namespace missing NUL/);

    // Invalid code_w_s total size, string length, missing NUL, and size mismatch
    expect(() => parseRaw(new Uint8Array([
      12,
      0,
      0,
      0,
      BSON_TYPE.JAVASCRIPT_WITH_SCOPE,
      0x61,
      0x00,
      10,
      0,
      0,
      0,
      0,
    ]))).toThrow(/Invalid BSON code_w_s size/);

    expect(() => parseRaw(new Uint8Array([
      22,
      0,
      0,
      0,
      BSON_TYPE.JAVASCRIPT_WITH_SCOPE,
      0x61,
      0x00,
      14,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      5,
      0,
      0,
      0,
      0,
      0,
      0,
    ]))).toThrow(/Invalid BSON code_w_s string length/);

    expect(() => parseRaw(new Uint8Array([
      22,
      0,
      0,
      0,
      BSON_TYPE.JAVASCRIPT_WITH_SCOPE,
      0x61,
      0x00,
      14,
      0,
      0,
      0,
      1,
      0,
      0,
      0,
      0x41,
      5,
      0,
      0,
      0,
      0,
      0,
    ]))).toThrow(/code_w_s string missing NUL/);

    expect(() => parseRaw(new Uint8Array([
      23,
      0,
      0,
      0,
      BSON_TYPE.JAVASCRIPT_WITH_SCOPE,
      0x61,
      0x00,
      15,
      0,
      0,
      0, // claims 15, actual is 4+4+1+5=14
      1,
      0,
      0,
      0,
      0x00,
      5,
      0,
      0,
      0,
      0,
      0,
      0,
    ]))).toThrow(/code_w_s size mismatch/);
  });

  it("rejects invalid event sequences in EventToBinaryTransformStream", async () => {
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

    await expect(run([{ name: "valueInt32", value: 1 }])).rejects.toThrow(/inside a document or array/);
    await expect(run([{ name: "startMap" }, { name: "valueInt32", value: 1 }])).rejects.toThrow(/Missing key/);
    await expect(run([{ name: "endMap" }])).rejects.toThrow(/Unexpected endMap/);
    await expect(run([{ name: "startArray" }])).rejects.toThrow(/Top-level BSON value/);
    await expect(run([{ name: "endArray" }])).rejects.toThrow(/Unexpected endArray/);
    await expect(run([{ name: "key", value: "a" }])).rejects.toThrow(/only valid inside/);
    await expect(run([{ name: "endCodeWithScope" }])).rejects.toThrow(/Unexpected endCodeWithScope/);
    await expect(run([{ name: "startMap" }])).rejects.toThrow(/Unclosed BSON container/);
    await expect(run([
      { name: "startMap" },
      { name: "key", value: "o" },
      { name: "valueObjectId", value: new Uint8Array(new ArrayBuffer(3)) },
    ])).rejects.toThrow(/Invalid BSON ObjectId length/);
    await expect(run([
      { name: "startMap" },
      { name: "key", value: "d" },
      { name: "valueDecimal128", value: new Uint8Array(new ArrayBuffer(3)) },
    ])).rejects.toThrow(/Invalid BSON Decimal128 length/);

    // Defensive guards in EventToObjectTransformStream on mismatched events
    const badObjStream = new ReadableStream<StreamEvent>({
      start(c) {
        c.enqueue({ name: "endMap" });
        c.enqueue({ name: "endArray" });
        c.enqueue({ name: "endCodeWithScope" });
        c.enqueue({ name: "key", value: "orphan" });
        c.enqueue({ name: "startMap" });
        c.enqueue({ name: "valueInt32", value: 1 }); // value without key
        c.enqueue({ name: "endMap" });
        c.close();
      },
    }).pipeThrough(new EventToObjectTransformStream());
    const objs: unknown[] = [];
    for await (const o of badObjStream) objs.push(o);
    expect(objs).toEqual([{}]);
  });
});

describe("@simple-api-stream/bson/json (Extended JSON v2 bridge)", () => {
  it("converts BSON events to Relaxed and Canonical Extended JSON v2", async () => {
    const oid = new BSONObjectId("507f1f77bcf86cd799439011");
    const doc = {
      i32: 42,
      i64Small: 100n,
      i64Big: 9007199254740993n,
      dbl: 1.5,
      negZero: -0,
      nan: Number.NaN,
      inf: Number.POSITIVE_INFINITY,
      ninf: Number.NEGATIVE_INFINITY,
      str: "hi",
      bool: true,
      nil: null,
      undef: undefined,
      arr: [1, 2],
      bin: new BSONBinary(new Uint8Array([0x61, 0x62]), 0),
      oid,
      date: new Date("2026-12-02T00:00:00.000Z"),
      preEpoch: new Date("1960-01-01T00:00:00.000Z"),
      re: /abc/i,
      dbp: new BSONDBPointer("db.c", oid),
      js: new BSONCode("1"),
      sym: new BSONSymbol("s"),
      cws: new BSONCode("x", { x: 1 }),
      ts: new BSONTimestamp(10, 2),
      dec: BSONDecimal128.fromString("12.34"),
      min: new BSONMinKey(),
      max: new BSONMaxKey(),
    };

    const bsonBytes = await encodeDocs([doc], { ignoreUndefined: false });

    const toExtendedJson = async (mode?: "relaxed" | "canonical"): Promise<Record<string, unknown>> => {
      const chunks: string[] = [];
      for await (const s of streamFromBytes(bsonBytes)
        .pipeThrough(new BinaryToEventTransformStream())
        .pipeThrough(new BSONEventToJSONEventTransformStream(mode ? { mode } : undefined))
        .pipeThrough(new json.EventToTextTransformStream())) {
        chunks.push(s);
      }
      return JSON.parse(chunks.join("")) as Record<string, unknown>;
    };

    const relaxed = await toExtendedJson();
    expect(relaxed.i32).toBe(42);
    expect(relaxed.i64Small).toBe(100);
    expect(relaxed.i64Big).toEqual({ $numberLong: "9007199254740993" });
    expect(relaxed.dbl).toBe(1.5);
    expect(relaxed.nan).toEqual({ $numberDouble: "NaN" });
    expect(relaxed.inf).toEqual({ $numberDouble: "Infinity" });
    expect(relaxed.ninf).toEqual({ $numberDouble: "-Infinity" });
    expect(relaxed.bin).toEqual({ $binary: { base64: "YWI=", subType: "00" } });
    expect(relaxed.oid).toEqual({ $oid: "507f1f77bcf86cd799439011" });
    expect(relaxed.date).toEqual({ $date: "2026-12-02T00:00:00.000Z" });
    expect(relaxed.preEpoch).toEqual({ $date: { $numberLong: "-315619200000" } });
    expect(relaxed.re).toEqual({ $regularExpression: { pattern: "abc", options: "i" } });
    expect(relaxed.dbp).toEqual({ $dbPointer: { $ref: "db.c", $id: { $oid: "507f1f77bcf86cd799439011" } } });
    expect(relaxed.js).toEqual({ $code: "1" });
    expect(relaxed.sym).toEqual({ $symbol: "s" });
    expect(relaxed.cws).toEqual({ $code: "x", $scope: { x: 1 } });
    expect(relaxed.ts).toEqual({ $timestamp: { t: 10, i: 2 } });
    expect(relaxed.dec).toEqual({ $numberDecimal: "12.34" });
    expect(relaxed.min).toEqual({ $minKey: 1 });
    expect(relaxed.max).toEqual({ $maxKey: 1 });
    expect(relaxed.undef).toEqual({ $undefined: true });

    const canonical = await toExtendedJson("canonical");
    expect(canonical.i32).toEqual({ $numberInt: "42" });
    expect(canonical.i64Small).toEqual({ $numberLong: "100" });
    expect(canonical.dbl).toEqual({ $numberDouble: "1.5" });
    expect(canonical.negZero).toEqual({ $numberDouble: "-0.0" });
    expect(canonical.date).toEqual({ $date: { $numberLong: String(Date.parse("2026-12-02T00:00:00.000Z")) } });
  });

  it("converts JSON (SAJ) events to BSON (SAB) events via JSONEventToBSONEventTransformStream", async () => {
    const jsonText = `/* comment */ { "a": 1, "b": 1.5, "c": "str", "d": true, "e": null, "f": [1, 2] }`;
    const src = new ReadableStream<string>({
      start(c) {
        c.enqueue(jsonText);
        c.close();
      },
    });

    const docs: Record<string, unknown>[] = [];
    for await (const doc of src
      .pipeThrough(new json.TextToEventTransformStream({ allowComments: true }))
      .pipeThrough(new JSONEventToBSONEventTransformStream())
      .pipeThrough(new EventToBinaryTransformStream())
      .pipeThrough(new BinaryToEventTransformStream())
      .pipeThrough(new EventToObjectTransformStream())) {
      docs.push(doc);
    }

    expect(docs).toEqual([{ a: 1, b: 1.5, c: "str", d: true, e: null, f: [1, 2] }]);
  });
});
