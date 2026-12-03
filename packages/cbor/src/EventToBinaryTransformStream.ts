import type { SACBEventInterface } from "./event-interface/index.js";
import { concatBytes, encodeFloat, encodeHead } from "./utils/index.js";

/**
 * Error thrown by `EventToBinaryTransformStream` when an invalid SACB event sequence is encountered.
 */
export class EventToBinaryTransformStreamError extends Error {
  /**
   * @param message Human-readable error description.
   * @param options Standard `ErrorOptions` (e.g. `cause`).
   */
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "EventToBinaryTransformStreamError";
  }
}

/**
 * Configuration options for `EventToBinaryTransformStream`.
 */
export type EventToBinaryTransformStreamOptions = {
  /**
   * When `true`, encodes all arrays and maps using indefinite-length encoding (`0x9F`/`0xBF` + `0xFF`).
   * When `false` (default), uses definite length if `event.length` is provided and `event.indefinite` is not `true`,
   * otherwise falls back to indefinite length.
   */
  indefinite?: boolean
  /**
   * When `true`, buffers output per document (or until flush) and emits a single combined `Uint8Array` chunk.
   * Defaults to `false` (streams chunks incrementally).
   */
  summarize?: boolean
};

type EncodeFrame =
  | { kind: "array", indefinite: boolean, expected: number | null, count: number }
  | { kind: "map", indefinite: boolean, expected: number | null, count: number, expectValue: boolean };

const MAX_UINT64 = 0xffffffffffffffffn;
const MIN_NEGINT64 = -0x10000000000000000n;
const textEncoder = new TextEncoder();

/**
 * A `TransformStream` that serializes SACB events into CBOR binary chunks (`Uint8Array`).
 */
export class EventToBinaryTransformStream extends TransformStream<SACBEventInterface, Uint8Array> {
  /**
   * @param options Configuration options for the transform stream.
   */
  constructor(options: EventToBinaryTransformStreamOptions = {}) {
    const forceIndefinite = options.indefinite ?? false;
    const summarize = options.summarize ?? false;
    const stack: EncodeFrame[] = [];
    const buffer: Uint8Array[] = [];
    let pendingTags = 0;

    const emit = (bytes: Uint8Array, controller: TransformStreamDefaultController<Uint8Array>) => {
      if (summarize) {
        buffer.push(bytes);
      }
      else {
        controller.enqueue(bytes);
      }
    };

    const flushBuffer = (controller: TransformStreamDefaultController<Uint8Array>) => {
      if (summarize && buffer.length > 0) {
        controller.enqueue(concatBytes(buffer));
        buffer.length = 0;
      }
    };

    const advanceContainer = () => {
      const top = stack[stack.length - 1];
      if (!top) return;
      if (top.kind === "array") {
        top.count += 1;
        if (top.expected !== null && top.count > top.expected) {
          throw new EventToBinaryTransformStreamError(
            `Array element count (${top.count}) exceeds declared length (${top.expected})`,
          );
        }
      }
      else {
        if (!top.expectValue) {
          top.expectValue = true;
        }
        else {
          top.expectValue = false;
          top.count += 1;
          if (top.expected !== null && top.count > top.expected) {
            throw new EventToBinaryTransformStreamError(
              `Map pair count (${top.count}) exceeds declared length (${top.expected})`,
            );
          }
        }
      }
    };

    super({
      transform: (event, controller) => {
        switch (event.name) {
          case "startDocument":
            if (stack.length > 0 || pendingTags > 0) {
              throw new EventToBinaryTransformStreamError("Unexpected startDocument inside open container or tag");
            }
            return;
          case "endDocument":
            if (stack.length > 0 || pendingTags > 0) {
              throw new EventToBinaryTransformStreamError("Unexpected endDocument with unclosed container or dangling tag");
            }
            flushBuffer(controller);
            return;
          case "error":
            throw new EventToBinaryTransformStreamError("Cannot serialize SACB error event", { cause: event.error });
          case "tag": {
            const tag = event.tag;
            if (typeof tag === "number") {
              if (!Number.isInteger(tag) || tag < 0) {
                throw new EventToBinaryTransformStreamError(`Invalid CBOR tag: ${tag}`);
              }
            }
            else if (tag < 0n || tag > MAX_UINT64) {
              throw new EventToBinaryTransformStreamError(`CBOR tag out of uint64 range: ${tag.toString()}`);
            }
            pendingTags += 1;
            emit(encodeHead(6, tag), controller);
            return;
          }
          case "startArray": {
            pendingTags = 0;
            const len = event.length;
            if (forceIndefinite || event.indefinite === true || len === undefined) {
              emit(new Uint8Array([0x9f]), controller);
              stack.push({ kind: "array", indefinite: true, expected: null, count: 0 });
            }
            else {
              if (!Number.isInteger(len) || len < 0) {
                throw new EventToBinaryTransformStreamError(`Invalid array length: ${len}`);
              }
              emit(encodeHead(4, len), controller);
              stack.push({ kind: "array", indefinite: false, expected: len, count: 0 });
            }
            return;
          }
          case "endArray": {
            if (pendingTags > 0) {
              throw new EventToBinaryTransformStreamError("Dangling tag before endArray");
            }
            const top = stack.pop();
            if (top?.kind !== "array") {
              throw new EventToBinaryTransformStreamError("Unexpected endArray without matching startArray");
            }
            if (top.indefinite) {
              emit(new Uint8Array([0xff]), controller);
            }
            else if (top.expected !== null && top.count !== top.expected) {
              throw new EventToBinaryTransformStreamError(
                `Array element count (${top.count}) does not match declared length (${top.expected})`,
              );
            }
            advanceContainer();
            return;
          }
          case "startMap": {
            pendingTags = 0;
            const len = event.length;
            if (forceIndefinite || event.indefinite === true || len === undefined) {
              emit(new Uint8Array([0xbf]), controller);
              stack.push({ kind: "map", indefinite: true, expected: null, count: 0, expectValue: false });
            }
            else {
              if (!Number.isInteger(len) || len < 0) {
                throw new EventToBinaryTransformStreamError(`Invalid map length: ${len}`);
              }
              emit(encodeHead(5, len), controller);
              stack.push({ kind: "map", indefinite: false, expected: len, count: 0, expectValue: false });
            }
            return;
          }
          case "endMap": {
            if (pendingTags > 0) {
              throw new EventToBinaryTransformStreamError("Dangling tag before endMap");
            }
            const top = stack.pop();
            if (top?.kind !== "map") {
              throw new EventToBinaryTransformStreamError("Unexpected endMap without matching startMap");
            }
            if (top.expectValue) {
              throw new EventToBinaryTransformStreamError("Incomplete map entry (missing value before endMap)");
            }
            if (top.indefinite) {
              emit(new Uint8Array([0xff]), controller);
            }
            else if (top.expected !== null && top.count !== top.expected) {
              throw new EventToBinaryTransformStreamError(
                `Map pair count (${top.count}) does not match declared length (${top.expected})`,
              );
            }
            advanceContainer();
            return;
          }
          case "value": {
            pendingTags = 0;
            switch (event.type) {
              case "integer": {
                const v = event.value;
                if (typeof v === "number") {
                  if (!Number.isInteger(v)) {
                    throw new EventToBinaryTransformStreamError(`Non-integer value in integer event: ${v}`);
                  }
                  if (v >= 0) {
                    emit(encodeHead(0, v), controller);
                  }
                  else {
                    emit(encodeHead(1, -1 - v), controller);
                  }
                }
                else {
                  if (v > MAX_UINT64 || v < MIN_NEGINT64) {
                    throw new EventToBinaryTransformStreamError(`CBOR integer out of 64-bit range: ${v.toString()}`);
                  }
                  if (v >= 0n) {
                    emit(encodeHead(0, v), controller);
                  }
                  else {
                    emit(encodeHead(1, -1n - v), controller);
                  }
                }
                break;
              }
              case "float":
                emit(encodeFloat(event.value, event.precision), controller);
                break;
              case "string": {
                const utf8 = textEncoder.encode(event.value);
                emit(encodeHead(3, utf8.byteLength), controller);
                if (utf8.byteLength > 0) emit(utf8, controller);
                break;
              }
              case "bytes": {
                emit(encodeHead(2, event.value.byteLength), controller);
                if (event.value.byteLength > 0) emit(event.value, controller);
                break;
              }
              case "boolean":
                emit(new Uint8Array([event.value ? 0xf5 : 0xf4]), controller);
                break;
              case "null":
                emit(new Uint8Array([0xf6]), controller);
                break;
              case "undefined":
                emit(new Uint8Array([0xf7]), controller);
                break;
              case "simple": {
                const s = event.value;
                if (!Number.isInteger(s) || s < 0 || s > 255 || (s >= 24 && s <= 31)) {
                  throw new EventToBinaryTransformStreamError(`Invalid CBOR simple value: ${s}`);
                }
                if (s < 24) {
                  emit(new Uint8Array([0xe0 | s]), controller);
                }
                else {
                  emit(new Uint8Array([0xf8, s]), controller);
                }
                break;
              }
            }
            advanceContainer();
            return;
          }
        }
      },
      flush: (controller) => {
        if (stack.length > 0 || pendingTags > 0) {
          throw new EventToBinaryTransformStreamError("Incomplete CBOR structure at end of stream");
        }
        flushBuffer(controller);
      },
    });
  }
}
