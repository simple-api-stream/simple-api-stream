import type { SAMPEventInterface } from "./event-interface/index.js";
import {
  concatBytes,
  encodeArrayHeader,
  encodeBytes,
  encodeExt,
  encodeFloat,
  encodeInteger,
  encodeMapHeader,
  encodeString,
} from "./utils/index.js";

/**
 * Error thrown by `EventToBinaryTransformStream` when an invalid SAMP event sequence is encountered.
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
   * When `true`, buffers output per document (or until flush) and emits a single combined `Uint8Array` chunk.
   * Defaults to `false` (streams chunks incrementally when container lengths are declared).
   */
  summarize?: boolean
};

type EncodeFrame =
  | { kind: "array", expected: number | null, count: number, chunks: Uint8Array[] | null }
  | { kind: "map", expected: number | null, count: number, expectValue: boolean, chunks: Uint8Array[] | null };

const MAX_UINT32 = 0xffffffff;

/**
 * A `TransformStream` that serializes SAMP events into MessagePack binary chunks (`Uint8Array`).
 * Streams directly in O(1) memory when `startArray` / `startMap` include `length`; when `length` is omitted
 * (for example when bridging from SAJ), buffers child bytes until `endArray` / `endMap` to emit the required length header.
 */
export class EventToBinaryTransformStream extends TransformStream<SAMPEventInterface, Uint8Array> {
  /**
   * @param options Configuration options for the transform stream.
   */
  constructor(options: EventToBinaryTransformStreamOptions = {}) {
    const summarize = options.summarize ?? false;
    const stack: EncodeFrame[] = [];
    const docBuffer: Uint8Array[] = [];

    const findActiveBuffer = (): Uint8Array[] | null => {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].chunks !== null) return stack[i].chunks;
      }
      return null;
    };

    const emit = (bytes: Uint8Array, controller: TransformStreamDefaultController<Uint8Array>) => {
      const containerBuf = findActiveBuffer();
      if (containerBuf !== null) {
        containerBuf.push(bytes);
      }
      else if (summarize) {
        docBuffer.push(bytes);
      }
      else {
        controller.enqueue(bytes);
      }
    };

    const flushDocBuffer = (controller: TransformStreamDefaultController<Uint8Array>) => {
      if (summarize && docBuffer.length > 0) {
        controller.enqueue(concatBytes(docBuffer));
        docBuffer.length = 0;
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
            if (stack.length > 0) {
              throw new EventToBinaryTransformStreamError("Unexpected startDocument inside open container");
            }
            return;
          case "endDocument":
            if (stack.length > 0) {
              throw new EventToBinaryTransformStreamError("Unexpected endDocument with unclosed container");
            }
            flushDocBuffer(controller);
            return;
          case "error":
            throw new EventToBinaryTransformStreamError("Cannot serialize SAMP error event", { cause: event.error });
          case "startArray": {
            const len = event.length;
            if (len !== undefined) {
              if (!Number.isInteger(len) || len < 0 || len > MAX_UINT32) {
                throw new EventToBinaryTransformStreamError(`Invalid array length: ${len}`);
              }
              emit(encodeArrayHeader(len), controller);
              stack.push({ kind: "array", expected: len, count: 0, chunks: null });
            }
            else {
              stack.push({ kind: "array", expected: null, count: 0, chunks: [] });
            }
            return;
          }
          case "endArray": {
            const top = stack.pop();
            if (top?.kind !== "array") {
              throw new EventToBinaryTransformStreamError("Unexpected endArray without matching startArray");
            }
            if (top.chunks !== null) {
              emit(encodeArrayHeader(top.count), controller);
              for (const c of top.chunks) emit(c, controller);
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
            const len = event.length;
            if (len !== undefined) {
              if (!Number.isInteger(len) || len < 0 || len > MAX_UINT32) {
                throw new EventToBinaryTransformStreamError(`Invalid map length: ${len}`);
              }
              emit(encodeMapHeader(len), controller);
              stack.push({ kind: "map", expected: len, count: 0, expectValue: false, chunks: null });
            }
            else {
              stack.push({ kind: "map", expected: null, count: 0, expectValue: false, chunks: [] });
            }
            return;
          }
          case "endMap": {
            const top = stack.pop();
            if (top?.kind !== "map") {
              throw new EventToBinaryTransformStreamError("Unexpected endMap without matching startMap");
            }
            if (top.expectValue) {
              throw new EventToBinaryTransformStreamError("Incomplete map entry (missing value before endMap)");
            }
            if (top.chunks !== null) {
              emit(encodeMapHeader(top.count), controller);
              for (const c of top.chunks) emit(c, controller);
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
            switch (event.type) {
              case "integer": {
                if (typeof event.value === "number" && !Number.isInteger(event.value)) {
                  throw new EventToBinaryTransformStreamError(`Non-integer value in integer event: ${event.value}`);
                }
                try {
                  emit(encodeInteger(event.value), controller);
                }
                catch (err) {
                  throw new EventToBinaryTransformStreamError((err as Error).message, { cause: err });
                }
                break;
              }
              case "float":
                emit(encodeFloat(event.value, event.precision), controller);
                break;
              case "string":
                emit(encodeString(event.value), controller);
                break;
              case "bytes":
                emit(encodeBytes(event.value), controller);
                break;
              case "boolean":
                emit(new Uint8Array([event.value ? 0xc3 : 0xc2]), controller);
                break;
              case "null":
                emit(new Uint8Array([0xc0]), controller);
                break;
              case "ext":
                if (!Number.isInteger(event.extType) || event.extType < -128 || event.extType > 127) {
                  throw new EventToBinaryTransformStreamError(`Invalid MessagePack extType: ${event.extType}`);
                }
                emit(encodeExt(event.extType, event.value), controller);
                break;
            }
            advanceContainer();
            return;
          }
        }
      },
      flush: (controller) => {
        if (stack.length > 0) {
          throw new EventToBinaryTransformStreamError("Incomplete MessagePack structure at end of stream");
        }
        flushDocBuffer(controller);
      },
    });
  }
}
