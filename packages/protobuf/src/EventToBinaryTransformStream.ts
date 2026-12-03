import type { SAPBEventInterface } from "./event-interface/index.js";
import { PROTOBUF_WIRE_TYPE, assertValidFieldNumber, encodeVarint } from "./wire.js";

/**
 * Configuration options for `EventToBinaryTransformStream`.
 */
export type EventToBinaryTransformStreamOptions = {
  /** When `true`, prepends each message with its varint byte length (default: `false`). */
  delimited?: boolean
};

function concatChunks(chunks: Uint8Array[]): Uint8Array<ArrayBuffer> {
  let total = 0;
  for (const c of chunks) total += c.byteLength;
  const out = new Uint8Array(new ArrayBuffer(total));
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.byteLength;
  }
  return out;
}

function encodeTag(fieldNumber: number, wireType: number): Uint8Array<ArrayBuffer> {
  assertValidFieldNumber(fieldNumber);
  return encodeVarint((BigInt(fieldNumber) << 3n) | BigInt(wireType));
}

/**
 * Serializes SAPB wire-format events into `Uint8Array` chunks.
 * In `delimited: true` mode, buffers each message to emit its varint length prefix before its bytes.
 */
export class EventToBinaryTransformStream
  extends TransformStream<SAPBEventInterface, Uint8Array<ArrayBuffer>> {
  /**
   * Creates a new `EventToBinaryTransformStream`.
   *
   * @param options Optional serialization configuration.
   */
  constructor(options?: EventToBinaryTransformStreamOptions) {
    const delimited = options?.delimited ?? false;
    let messageChunks: Uint8Array[] = [];

    const emit = (
      chunk: Uint8Array<ArrayBuffer>,
      controller: TransformStreamDefaultController<Uint8Array<ArrayBuffer>>,
    ): void => {
      if (delimited) {
        messageChunks.push(chunk);
      }
      else {
        controller.enqueue(chunk);
      }
    };

    super({
      transform(event, controller) {
        switch (event.name) {
          case "startDocument":
          case "endDocument":
            break;

          case "startMessage":
            messageChunks = [];
            break;

          case "endMessage":
            if (delimited) {
              const body = concatChunks(messageChunks);
              messageChunks = [];
              const prefix = encodeVarint(body.byteLength);
              controller.enqueue(concatChunks([prefix, body]));
            }
            break;

          case "fieldVarint": {
            const tag = encodeTag(event.fieldNumber, PROTOBUF_WIRE_TYPE.VARINT);
            const val = encodeVarint(event.value);
            emit(concatChunks([tag, val]), controller);
            break;
          }

          case "fieldFixed64": {
            if (event.value.byteLength !== 8) {
              throw new Error(`Invalid fixed64 byte length: expected 8, got ${event.value.byteLength}`);
            }
            const tag = encodeTag(event.fieldNumber, PROTOBUF_WIRE_TYPE.I64);
            emit(concatChunks([tag, event.value]), controller);
            break;
          }

          case "fieldLengthDelimited": {
            const tag = encodeTag(event.fieldNumber, PROTOBUF_WIRE_TYPE.LEN);
            const len = encodeVarint(event.value.byteLength);
            emit(concatChunks([tag, len, event.value]), controller);
            break;
          }

          case "fieldFixed32": {
            if (event.value.byteLength !== 4) {
              throw new Error(`Invalid fixed32 byte length: expected 4, got ${event.value.byteLength}`);
            }
            const tag = encodeTag(event.fieldNumber, PROTOBUF_WIRE_TYPE.I32);
            emit(concatChunks([tag, event.value]), controller);
            break;
          }

          case "startGroup":
            emit(encodeTag(event.fieldNumber, PROTOBUF_WIRE_TYPE.SGROUP), controller);
            break;

          case "endGroup":
            emit(encodeTag(event.fieldNumber, PROTOBUF_WIRE_TYPE.EGROUP), controller);
            break;
        }
      },
    });
  }
}
