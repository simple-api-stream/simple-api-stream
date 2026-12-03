import {
  EndArrayEvent,
  EndCodeWithScopeEvent,
  EndDocumentEvent,
  EndMapEvent,
  KeyEvent,
  StartArrayEvent,
  StartCodeWithScopeEvent,
  StartDocumentEvent,
  StartMapEvent,
  ValueBinaryEvent,
  ValueBooleanEvent,
  ValueDBPointerEvent,
  ValueDateTimeEvent,
  ValueDecimal128Event,
  ValueDoubleEvent,
  ValueInt32Event,
  ValueInt64Event,
  ValueJavaScriptEvent,
  ValueMaxKeyEvent,
  ValueMinKeyEvent,
  ValueNullEvent,
  ValueObjectIdEvent,
  ValueRegExpEvent,
  ValueStringEvent,
  ValueSymbolEvent,
  ValueTimestampEvent,
  ValueUndefinedEvent,
} from "./event/index.js";
import type { SABEventInterface } from "./event-interface/index.js";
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
} from "./values.js";

/**
 * Configuration options for `ObjectToEventTransformStream`.
 */
export type ObjectToEventTransformStreamOptions = {
  /** When `true`, omits object properties whose value is `undefined` (default: `true`). */
  ignoreUndefined?: boolean
};

const INT32_MIN = -2147483648;
const INT32_MAX = 2147483647;

/**
 * Converts JavaScript document objects (and BSON wrapper instances) into a stream of SAB events.
 */
export class ObjectToEventTransformStream<T = Record<string, unknown>>
  extends TransformStream<T, SABEventInterface> {
  /**
   * Creates a new `ObjectToEventTransformStream`.
   *
   * @param options Optional serialization configuration.
   */
  constructor(options?: ObjectToEventTransformStreamOptions) {
    const ignoreUndefined = options?.ignoreUndefined ?? true;

    const emitValue = (
      val: unknown,
      controller: TransformStreamDefaultController<SABEventInterface>,
    ): void => {
      if (val === null) {
        controller.enqueue(new ValueNullEvent());
        return;
      }
      if (val === undefined) {
        controller.enqueue(new ValueUndefinedEvent());
        return;
      }
      if (typeof val === "boolean") {
        controller.enqueue(new ValueBooleanEvent(val));
        return;
      }
      if (typeof val === "number") {
        if (Number.isInteger(val) && !Object.is(val, -0) && val >= INT32_MIN && val <= INT32_MAX) {
          controller.enqueue(new ValueInt32Event(val));
        }
        else {
          controller.enqueue(new ValueDoubleEvent(val));
        }
        return;
      }
      if (typeof val === "bigint") {
        controller.enqueue(new ValueInt64Event(val));
        return;
      }
      if (typeof val === "string") {
        controller.enqueue(new ValueStringEvent(val));
        return;
      }
      if (val instanceof Date) {
        controller.enqueue(new ValueDateTimeEvent(BigInt(val.getTime())));
        return;
      }
      if (val instanceof RegExp) {
        const sortedFlags = [...val.flags].sort().join("");
        controller.enqueue(new ValueRegExpEvent(val.source, sortedFlags));
        return;
      }
      if (val instanceof Uint8Array) {
        controller.enqueue(new ValueBinaryEvent(val, BSON_BINARY_SUBTYPE.GENERIC));
        return;
      }
      if (val instanceof BSONBinary) {
        controller.enqueue(new ValueBinaryEvent(val.bytes, val.subtype));
        return;
      }
      if (val instanceof BSONObjectId) {
        controller.enqueue(new ValueObjectIdEvent(val.bytes));
        return;
      }
      if (val instanceof BSONTimestamp) {
        controller.enqueue(new ValueTimestampEvent(val.t, val.i));
        return;
      }
      if (val instanceof BSONDecimal128) {
        controller.enqueue(new ValueDecimal128Event(val.bytes));
        return;
      }
      if (val instanceof BSONRegExp) {
        controller.enqueue(new ValueRegExpEvent(val.pattern, val.options));
        return;
      }
      if (val instanceof BSONCode) {
        if (val.scope !== undefined) {
          controller.enqueue(new StartCodeWithScopeEvent(val.code));
          emitDocument(val.scope, controller);
          controller.enqueue(new EndCodeWithScopeEvent());
        }
        else {
          controller.enqueue(new ValueJavaScriptEvent(val.code));
        }
        return;
      }
      if (val instanceof BSONMinKey) {
        controller.enqueue(new ValueMinKeyEvent());
        return;
      }
      if (val instanceof BSONMaxKey) {
        controller.enqueue(new ValueMaxKeyEvent());
        return;
      }
      if (val instanceof BSONSymbol) {
        controller.enqueue(new ValueSymbolEvent(val.value));
        return;
      }
      if (val instanceof BSONDBPointer) {
        controller.enqueue(new ValueDBPointerEvent(val.namespace, val.oid.bytes));
        return;
      }
      if (Array.isArray(val)) {
        controller.enqueue(new StartArrayEvent());
        for (const item of val) {
          emitValue(item, controller);
        }
        controller.enqueue(new EndArrayEvent());
        return;
      }
      if (val instanceof Map) {
        controller.enqueue(new StartMapEvent());
        for (const [k, v] of val.entries()) {
          if (v === undefined && ignoreUndefined) continue;
          controller.enqueue(new KeyEvent(String(k)));
          emitValue(v, controller);
        }
        controller.enqueue(new EndMapEvent());
        return;
      }
      if (typeof val === "object") {
        emitDocument(val as Record<string, unknown>, controller);
        return;
      }
      throw new Error(`Unsupported BSON value type: ${typeof val}`);
    };

    const emitDocument = (
      obj: Record<string, unknown>,
      controller: TransformStreamDefaultController<SABEventInterface>,
    ): void => {
      controller.enqueue(new StartMapEvent());
      for (const [k, v] of Object.entries(obj)) {
        if (v === undefined && ignoreUndefined) continue;
        controller.enqueue(new KeyEvent(k));
        emitValue(v, controller);
      }
      controller.enqueue(new EndMapEvent());
    };

    super({
      transform(doc, controller) {
        if (doc === null || typeof doc !== "object" || Array.isArray(doc)) {
          throw new Error("Top-level BSON value must be a document object");
        }
        controller.enqueue(new StartDocumentEvent());
        if (doc instanceof Map) {
          emitValue(doc, controller);
        }
        else {
          emitDocument(doc as Record<string, unknown>, controller);
        }
        controller.enqueue(new EndDocumentEvent());
      },
    });
  }
}
