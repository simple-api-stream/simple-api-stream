import {
  EndArrayEvent,
  EndDocumentEvent,
  EndMapEvent,
  StartArrayEvent,
  StartDocumentEvent,
  StartMapEvent,
  ValueBooleanEvent,
  ValueBytesEvent,
  ValueExtEvent,
  ValueFloatEvent,
  ValueIntegerEvent,
  ValueNullEvent,
  ValueStringEvent,
} from "./event/index.js";
import type { SAMPEventInterface } from "./event-interface/index.js";
import { MsgPackExtValue } from "./EventToObjectTransformStream.js";
import { encodeTimestamp } from "./utils/index.js";

/**
 * Error thrown by `ObjectToEventTransformStream` when encountering unsupported or circular values.
 */
export class ObjectToEventTransformStreamError extends Error {
  /**
   * @param message Human-readable error description.
   * @param options Standard `ErrorOptions` (e.g. `cause`).
   */
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "ObjectToEventTransformStreamError";
  }
}

/**
 * Policy for handling unsupported JavaScript values (`undefined`, `function`, `symbol`).
 */
export type ObjectToEventUnsupportedHandler =
  | "throw"
  | "skip"
  | "null";

/**
 * Custom encoder hook for mapping arbitrary JavaScript values into MessagePack extension (`ext`) payloads.
 * Return `null` or `undefined` to fall back to default encoding.
 */
export type MsgPackExtEncoder = (
  value: unknown,
) => { extType: number, data: Uint8Array } | MsgPackExtValue | null | undefined;

/**
 * Configuration options for `ObjectToEventTransformStream`.
 */
export type ObjectToEventTransformStreamOptions = {
  /** Emit `startDocument` and `endDocument` around each input value (default: `true`). */
  makeDocument?: boolean
  /** When `true`, omits plain object properties whose value is `undefined` (default: `true`). */
  ignoreUndefined?: boolean
  /** How to handle unsupported values (`undefined` at top level / in arrays, `function`, `symbol`): `"throw"` (default), `"skip"`, or `"null"`. */
  unSupported?: ObjectToEventUnsupportedHandler
  /** Optional custom encoder hook invoked for object values before built-in / plain-object serialization. */
  encodeExt?: MsgPackExtEncoder
};

const MAX_UINT64 = 0xffffffffffffffffn;
const MIN_INT64 = -0x8000000000000000n;

/**
 * A `TransformStream` that converts JavaScript values of type `T` into SAMP events.
 */
export class ObjectToEventTransformStream<T = unknown> extends TransformStream<T, SAMPEventInterface> {
  /**
   * @param options Configuration options for the transform stream.
   */
  constructor(options: ObjectToEventTransformStreamOptions = {}) {
    const makeDocument = options.makeDocument ?? true;
    const ignoreUndefined = options.ignoreUndefined ?? true;
    const unSupported = options.unSupported ?? "throw";
    const encodeExt = options.encodeExt;

    const isUnsupported = (v: unknown): boolean =>
      v === undefined || typeof v === "function" || typeof v === "symbol";

    const emitValue = (
      value: unknown,
      controller: TransformStreamDefaultController<SAMPEventInterface>,
      ancestors: Set<object>,
    ): boolean => {
      if (value === null) {
        controller.enqueue(new ValueNullEvent());
        return true;
      }

      switch (typeof value) {
        case "boolean":
          controller.enqueue(new ValueBooleanEvent(value));
          return true;
        case "number":
          if (Number.isInteger(value) && Number.isSafeInteger(value) && !Object.is(value, -0)) {
            controller.enqueue(new ValueIntegerEvent(value));
          }
          else {
            controller.enqueue(new ValueFloatEvent(value));
          }
          return true;
        case "bigint":
          if (value < MIN_INT64 || value > MAX_UINT64) {
            throw new ObjectToEventTransformStreamError(`MessagePack bigint out of 64-bit range: ${value.toString()}`);
          }
          controller.enqueue(new ValueIntegerEvent(value));
          return true;
        case "string":
          controller.enqueue(new ValueStringEvent(value));
          return true;
        case "undefined":
        case "function":
        case "symbol":
          if (unSupported === "skip") return false;
          if (unSupported === "null") {
            controller.enqueue(new ValueNullEvent());
            return true;
          }
          throw new ObjectToEventTransformStreamError(`Unsupported value type: ${typeof value}`);
      }

      if (value instanceof MsgPackExtValue) {
        controller.enqueue(new ValueExtEvent(value.extType, value.data));
        return true;
      }
      if (encodeExt) {
        const custom = encodeExt(value);
        if (custom != null) {
          controller.enqueue(new ValueExtEvent(custom.extType, custom.data));
          return true;
        }
      }
      if (value instanceof Uint8Array) {
        controller.enqueue(new ValueBytesEvent(value));
        return true;
      }
      if (ArrayBuffer.isView(value)) {
        controller.enqueue(new ValueBytesEvent(new Uint8Array(value.buffer, value.byteOffset, value.byteLength)));
        return true;
      }
      if (value instanceof ArrayBuffer) {
        controller.enqueue(new ValueBytesEvent(new Uint8Array(value)));
        return true;
      }
      if (value instanceof Date) {
        controller.enqueue(new ValueExtEvent(-1, encodeTimestamp(value)));
        return true;
      }

      const obj = value;
      if (ancestors.has(obj)) {
        throw new ObjectToEventTransformStreamError("Circular reference detected");
      }
      ancestors.add(obj);
      try {
        if (Array.isArray(obj)) {
          const items = unSupported === "skip"
            ? obj.filter(item => !isUnsupported(item))
            : obj;
          controller.enqueue(new StartArrayEvent(items.length));
          for (const item of items) {
            emitValue(item, controller, ancestors);
          }
          controller.enqueue(new EndArrayEvent());
          return true;
        }
        if (obj instanceof Set) {
          const items = [...obj].filter(item => unSupported !== "skip" || !isUnsupported(item));
          controller.enqueue(new StartArrayEvent(items.length));
          for (const item of items) {
            emitValue(item, controller, ancestors);
          }
          controller.enqueue(new EndArrayEvent());
          return true;
        }
        if (obj instanceof Map) {
          const entries = [...obj.entries()].filter(([k, v]) =>
            unSupported !== "skip" || (!isUnsupported(k) && !isUnsupported(v)));
          controller.enqueue(new StartMapEvent(entries.length));
          for (const [k, v] of entries) {
            emitValue(k, controller, ancestors);
            emitValue(v, controller, ancestors);
          }
          controller.enqueue(new EndMapEvent());
          return true;
        }

        const record = obj as Record<string, unknown>;
        const entries = Object.entries(record).filter(([, v]) => {
          if (ignoreUndefined && v === undefined) return false;
          if (unSupported === "skip" && isUnsupported(v)) return false;
          return true;
        });
        controller.enqueue(new StartMapEvent(entries.length));
        for (const [k, v] of entries) {
          controller.enqueue(new ValueStringEvent(k));
          emitValue(v, controller, ancestors);
        }
        controller.enqueue(new EndMapEvent());
        return true;
      }
      finally {
        ancestors.delete(obj);
      }
    };

    super({
      transform: (chunk, controller) => {
        if (makeDocument) {
          controller.enqueue(new StartDocumentEvent());
        }
        emitValue(chunk, controller, new Set());
        if (makeDocument) {
          controller.enqueue(new EndDocumentEvent());
        }
      },
    });
  }
}
