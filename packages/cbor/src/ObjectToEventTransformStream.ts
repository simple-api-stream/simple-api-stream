import {
  EndArrayEvent,
  EndDocumentEvent,
  EndMapEvent,
  StartArrayEvent,
  StartDocumentEvent,
  StartMapEvent,
  TagEvent,
  ValueBooleanEvent,
  ValueBytesEvent,
  ValueFloatEvent,
  ValueIntegerEvent,
  ValueNullEvent,
  ValueSimpleEvent,
  ValueStringEvent,
  ValueUndefinedEvent,
} from "./event/index.js";
import type { SACBEventInterface } from "./event-interface/index.js";
import { CBORSimpleValue, CBORTaggedValue } from "./EventToObjectTransformStream.js";
import { bigintToBytes } from "./utils/index.js";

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
 * Policy for handling unsupported JavaScript values (e.g. `function`, `symbol`).
 */
export type ObjectToEventUnsupportedHandler =
  | "throw"
  | "skip"
  | "null"
  | "undefined";

/**
 * Custom encoder hook for mapping arbitrary JavaScript values into CBOR semantic tags.
 * Return `null` or `undefined` to fall back to default encoding.
 */
export type CBORTagEncoder = (
  value: unknown,
) => { tag: number | bigint, value: unknown } | CBORTaggedValue | null | undefined;

/**
 * Configuration options for `ObjectToEventTransformStream`.
 */
export type ObjectToEventTransformStreamOptions = {
  /** Emit `startDocument` and `endDocument` around each input value (default: `true`). */
  makeDocument?: boolean
  /** How to encode `Date` instances: `"epoch"` (Tag 1, default) or `"iso"` (Tag 0). */
  dateFormat?: "epoch" | "iso"
  /** When `true`, omits plain object properties whose value is `undefined` (default: `false`). */
  ignoreUndefined?: boolean
  /** How to handle unsupported values (`function`, `symbol`): `"throw"` (default), `"skip"`, `"null"`, or `"undefined"`. */
  unSupported?: ObjectToEventUnsupportedHandler
  /** Optional custom encoder hook invoked for object values before built-in / plain-object serialization. */
  encodeTag?: CBORTagEncoder
};

const MAX_UINT64 = 0xffffffffffffffffn;
const MIN_NEGINT64 = -0x10000000000000000n;

/**
 * A `TransformStream` that converts JavaScript values of type `T` into SACB events.
 */
export class ObjectToEventTransformStream<T = unknown> extends TransformStream<T, SACBEventInterface> {
  /**
   * @param options Configuration options for the transform stream.
   */
  constructor(options: ObjectToEventTransformStreamOptions = {}) {
    const makeDocument = options.makeDocument ?? true;
    const dateFormat = options.dateFormat ?? "epoch";
    const ignoreUndefined = options.ignoreUndefined ?? false;
    const unSupported = options.unSupported ?? "throw";
    const encodeTag = options.encodeTag;

    const emitValue = (
      value: unknown,
      controller: TransformStreamDefaultController<SACBEventInterface>,
      ancestors: Set<object>,
    ): boolean => {
      if (value === null) {
        controller.enqueue(new ValueNullEvent());
        return true;
      }
      if (value === undefined) {
        controller.enqueue(new ValueUndefinedEvent());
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
          if (value >= MIN_NEGINT64 && value <= MAX_UINT64) {
            controller.enqueue(new ValueIntegerEvent(value));
          }
          else if (value > MAX_UINT64) {
            controller.enqueue(new TagEvent(2));
            controller.enqueue(new ValueBytesEvent(bigintToBytes(value)));
          }
          else {
            controller.enqueue(new TagEvent(3));
            controller.enqueue(new ValueBytesEvent(bigintToBytes(-1n - value)));
          }
          return true;
        case "string":
          controller.enqueue(new ValueStringEvent(value));
          return true;
        case "function":
        case "symbol":
          if (unSupported === "skip") return false;
          if (unSupported === "null") {
            controller.enqueue(new ValueNullEvent());
            return true;
          }
          if (unSupported === "undefined") {
            controller.enqueue(new ValueUndefinedEvent());
            return true;
          }
          throw new ObjectToEventTransformStreamError(`Unsupported value type: ${typeof value}`);
      }

      // Object types
      if (value instanceof CBORSimpleValue) {
        controller.enqueue(new ValueSimpleEvent(value.value));
        return true;
      }
      if (value instanceof CBORTaggedValue) {
        controller.enqueue(new TagEvent(value.tag));
        emitValue(value.value, controller, ancestors);
        return true;
      }
      if (encodeTag) {
        const custom = encodeTag(value);
        if (custom != null) {
          controller.enqueue(new TagEvent(custom.tag));
          emitValue(custom.value, controller, ancestors);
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
        if (dateFormat === "iso") {
          controller.enqueue(new TagEvent(0));
          controller.enqueue(new ValueStringEvent(value.toISOString()));
        }
        else {
          controller.enqueue(new TagEvent(1));
          const seconds = value.getTime() / 1000;
          if (Number.isInteger(seconds) && Number.isSafeInteger(seconds)) {
            controller.enqueue(new ValueIntegerEvent(seconds));
          }
          else {
            controller.enqueue(new ValueFloatEvent(seconds));
          }
        }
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
            ? obj.filter(item => typeof item !== "function" && typeof item !== "symbol")
            : obj;
          controller.enqueue(new StartArrayEvent(items.length, false));
          for (const item of items) {
            emitValue(item, controller, ancestors);
          }
          controller.enqueue(new EndArrayEvent());
          return true;
        }
        if (obj instanceof Set) {
          const items = [...obj].filter(item =>
            unSupported !== "skip" || (typeof item !== "function" && typeof item !== "symbol"));
          controller.enqueue(new StartArrayEvent(items.length, false));
          for (const item of items) {
            emitValue(item, controller, ancestors);
          }
          controller.enqueue(new EndArrayEvent());
          return true;
        }
        if (obj instanceof Map) {
          const entries = [...obj.entries()].filter(([k, v]) =>
            unSupported !== "skip" || (
              typeof k !== "function" && typeof k !== "symbol"
              && typeof v !== "function" && typeof v !== "symbol"
            ));
          controller.enqueue(new StartMapEvent(entries.length, false));
          for (const [k, v] of entries) {
            emitValue(k, controller, ancestors);
            emitValue(v, controller, ancestors);
          }
          controller.enqueue(new EndMapEvent());
          return true;
        }

        // Plain object
        const record = obj as Record<string, unknown>;
        const entries = Object.entries(record).filter(([, v]) => {
          if (ignoreUndefined && v === undefined) return false;
          if (unSupported === "skip" && (typeof v === "function" || typeof v === "symbol")) return false;
          return true;
        });
        controller.enqueue(new StartMapEvent(entries.length, false));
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
