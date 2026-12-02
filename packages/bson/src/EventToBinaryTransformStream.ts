import type { SABEventInterface } from "./event-interface/index.js";
import { BSON_TYPE } from "./values.js";

const textEncoder = new TextEncoder();

class ByteBuilder {
  #buf: Uint8Array<ArrayBuffer>;
  #len = 0;

  constructor(initialCapacity = 64) {
    this.#buf = new Uint8Array(new ArrayBuffer(initialCapacity));
  }

  get length(): number {
    return this.#len;
  }

  #ensure(extra: number): void {
    const needed = this.#len + extra;
    if (needed <= this.#buf.byteLength) return;
    let nextCap = this.#buf.byteLength * 2;
    while (nextCap < needed) nextCap *= 2;
    const next = new Uint8Array(new ArrayBuffer(nextCap));
    next.set(this.#buf.subarray(0, this.#len));
    this.#buf = next;
  }

  writeByte(b: number): void {
    this.#ensure(1);
    this.#buf[this.#len++] = b & 0xff;
  }

  writeBytes(bytes: Uint8Array): void {
    this.#ensure(bytes.byteLength);
    this.#buf.set(bytes, this.#len);
    this.#len += bytes.byteLength;
  }

  writeInt32(val: number): void {
    this.#ensure(4);
    const dv = new DataView(this.#buf.buffer, this.#buf.byteOffset + this.#len, 4);
    dv.setInt32(0, val, true);
    this.#len += 4;
  }

  writeUint32(val: number): void {
    this.#ensure(4);
    const dv = new DataView(this.#buf.buffer, this.#buf.byteOffset + this.#len, 4);
    dv.setUint32(0, val, true);
    this.#len += 4;
  }

  writeFloat64(val: number): void {
    this.#ensure(8);
    const dv = new DataView(this.#buf.buffer, this.#buf.byteOffset + this.#len, 8);
    dv.setFloat64(0, val, true);
    this.#len += 8;
  }

  writeInt64(val: bigint): void {
    this.#ensure(8);
    const dv = new DataView(this.#buf.buffer, this.#buf.byteOffset + this.#len, 8);
    dv.setBigInt64(0, val, true);
    this.#len += 8;
  }

  writeCString(str: string): void {
    const encoded = textEncoder.encode(str);
    this.writeBytes(encoded);
    this.writeByte(0x00);
  }

  writeString(str: string): void {
    const encoded = textEncoder.encode(str);
    this.writeInt32(encoded.byteLength + 1);
    this.writeBytes(encoded);
    this.writeByte(0x00);
  }

  patchInt32(offset: number, val: number): void {
    const dv = new DataView(this.#buf.buffer, this.#buf.byteOffset + offset, 4);
    dv.setInt32(0, val, true);
  }

  toUint8Array(): Uint8Array<ArrayBuffer> {
    const out = new Uint8Array(new ArrayBuffer(this.#len));
    out.set(this.#buf.subarray(0, this.#len));
    return out;
  }
}

type EncodeFrame =
  | { kind: "map", sizeOffset: number, pendingKey: string | null }
  | { kind: "array", sizeOffset: number, index: number }
  | { kind: "codeWithScope", sizeOffset: number };

/**
 * Serializes SAB events into BSON 1.1 binary chunks (`Uint8Array`),
 * backpatching each container's int32 byte length and flushing each top-level document as it completes.
 */
export class EventToBinaryTransformStream
  extends TransformStream<SABEventInterface, Uint8Array<ArrayBuffer>> {
  constructor() {
    let builder: ByteBuilder | null = null;
    const frames: EncodeFrame[] = [];

    const writeElementHeader = (elemType: number): void => {
      const top = frames[frames.length - 1];
      if (!top || top.kind === "codeWithScope") {
        throw new Error("BSON value must appear inside a document or array");
      }
      builder!.writeByte(elemType);
      if (top.kind === "map") {
        if (top.pendingKey === null) {
          throw new Error("Missing key before value in BSON document");
        }
        builder!.writeCString(top.pendingKey);
        top.pendingKey = null;
      }
      else {
        builder!.writeCString(String(top.index++));
      }
    };

    super({
      transform(event, controller) {
        switch (event.name) {
          case "startDocument":
          case "endDocument":
            break;

          case "startMap": {
            if (frames.length === 0) {
              builder = new ByteBuilder();
            }
            else {
              const top = frames[frames.length - 1];
              if (top.kind !== "codeWithScope") {
                writeElementHeader(BSON_TYPE.DOCUMENT);
              }
            }
            const sizeOffset = builder!.length;
            builder!.writeInt32(0); // placeholder
            frames.push({ kind: "map", sizeOffset, pendingKey: null });
            break;
          }

          case "endMap": {
            const frame = frames.pop();
            if (!frame || frame.kind !== "map") {
              throw new Error("Unexpected endMap event");
            }
            builder!.writeByte(0x00);
            builder!.patchInt32(frame.sizeOffset, builder!.length - frame.sizeOffset);
            if (frames.length === 0) {
              controller.enqueue(builder!.toUint8Array());
              builder = null;
            }
            break;
          }

          case "startArray": {
            if (frames.length === 0) {
              throw new Error("Top-level BSON value must be a document (startMap)");
            }
            writeElementHeader(BSON_TYPE.ARRAY);
            const sizeOffset = builder!.length;
            builder!.writeInt32(0); // placeholder
            frames.push({ kind: "array", sizeOffset, index: 0 });
            break;
          }

          case "endArray": {
            const frame = frames.pop();
            if (!frame || frame.kind !== "array") {
              throw new Error("Unexpected endArray event");
            }
            builder!.writeByte(0x00);
            builder!.patchInt32(frame.sizeOffset, builder!.length - frame.sizeOffset);
            break;
          }

          case "key": {
            const top = frames[frames.length - 1];
            if (!top || top.kind !== "map") {
              throw new Error("Key event is only valid inside a BSON document");
            }
            top.pendingKey = event.value;
            break;
          }

          case "valueDouble":
            writeElementHeader(BSON_TYPE.DOUBLE);
            builder!.writeFloat64(event.value);
            break;

          case "valueString":
            writeElementHeader(BSON_TYPE.STRING);
            builder!.writeString(event.value);
            break;

          case "valueBinary":
            writeElementHeader(BSON_TYPE.BINARY);
            builder!.writeInt32(event.value.byteLength);
            builder!.writeByte(event.subtype);
            builder!.writeBytes(event.value);
            break;

          case "valueUndefined":
            writeElementHeader(BSON_TYPE.UNDEFINED);
            break;

          case "valueObjectId":
            if (event.value.byteLength !== 12) {
              throw new Error(`Invalid BSON ObjectId length: expected 12, got ${event.value.byteLength}`);
            }
            writeElementHeader(BSON_TYPE.OBJECT_ID);
            builder!.writeBytes(event.value);
            break;

          case "valueBoolean":
            writeElementHeader(BSON_TYPE.BOOLEAN);
            builder!.writeByte(event.value ? 0x01 : 0x00);
            break;

          case "valueDateTime":
            writeElementHeader(BSON_TYPE.DATETIME);
            builder!.writeInt64(event.value);
            break;

          case "valueNull":
            writeElementHeader(BSON_TYPE.NULL);
            break;

          case "valueRegExp":
            writeElementHeader(BSON_TYPE.REGEXP);
            builder!.writeCString(event.pattern);
            builder!.writeCString(event.options);
            break;

          case "valueDBPointer":
            writeElementHeader(BSON_TYPE.DB_POINTER);
            builder!.writeString(event.namespace);
            builder!.writeBytes(event.oid);
            break;

          case "valueJavaScript":
            writeElementHeader(BSON_TYPE.JAVASCRIPT);
            builder!.writeString(event.code);
            break;

          case "valueSymbol":
            writeElementHeader(BSON_TYPE.SYMBOL);
            builder!.writeString(event.value);
            break;

          case "startCodeWithScope": {
            writeElementHeader(BSON_TYPE.JAVASCRIPT_WITH_SCOPE);
            const sizeOffset = builder!.length;
            builder!.writeInt32(0); // placeholder for total cws size
            builder!.writeString(event.code);
            frames.push({ kind: "codeWithScope", sizeOffset });
            break;
          }

          case "endCodeWithScope": {
            const frame = frames.pop();
            if (!frame || frame.kind !== "codeWithScope") {
              throw new Error("Unexpected endCodeWithScope event");
            }
            builder!.patchInt32(frame.sizeOffset, builder!.length - frame.sizeOffset);
            break;
          }

          case "valueInt32":
            writeElementHeader(BSON_TYPE.INT32);
            builder!.writeInt32(event.value);
            break;

          case "valueTimestamp":
            writeElementHeader(BSON_TYPE.TIMESTAMP);
            builder!.writeUint32(event.i);
            builder!.writeUint32(event.t);
            break;

          case "valueInt64":
            writeElementHeader(BSON_TYPE.INT64);
            builder!.writeInt64(event.value);
            break;

          case "valueDecimal128":
            if (event.value.byteLength !== 16) {
              throw new Error(`Invalid BSON Decimal128 length: expected 16, got ${event.value.byteLength}`);
            }
            writeElementHeader(BSON_TYPE.DECIMAL128);
            builder!.writeBytes(event.value);
            break;

          case "valueMinKey":
            writeElementHeader(BSON_TYPE.MIN_KEY);
            break;

          case "valueMaxKey":
            writeElementHeader(BSON_TYPE.MAX_KEY);
            break;
        }
      },
      flush() {
        if (frames.length > 0) {
          throw new Error("Unclosed BSON container at end of stream");
        }
      },
    });
  }
}
