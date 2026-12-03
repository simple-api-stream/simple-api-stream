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
 * Configuration options for `EventToObjectTransformStream`.
 */
export type EventToObjectTransformStreamOptions = {
  /** When `true`, emits each document in a multi-document BSON stream (default: `false`). */
  multiple?: boolean
  /** When `true`, promotes BSON RegExp to native JS `RegExp` (default: `true`). Set `false` for `BSONRegExp`. */
  promoteRegExp?: boolean
  /** When `true`, promotes generic Binary (`subtype: 0`) to plain `Uint8Array` instead of `BSONBinary` (default: `false`). */
  promoteBinary?: boolean
};

type ContainerFrame =
  | { kind: "map", obj: Record<string, unknown>, pendingKey: string | null }
  | { kind: "array", arr: unknown[] }
  | { kind: "codeWithScope", code: string, scope?: Record<string, unknown> };

/**
 * Reconstructs JavaScript objects from a stream of SAB events.
 */
export class EventToObjectTransformStream<T = Record<string, unknown>>
  extends TransformStream<SABEventInterface, T> {
  /**
   * Creates a new `EventToObjectTransformStream`.
   *
   * @param options Optional reconstruction configuration.
   */
  constructor(options?: EventToObjectTransformStreamOptions) {
    const multiple = options?.multiple ?? false;
    const promoteRegExp = options?.promoteRegExp ?? true;
    const promoteBinary = options?.promoteBinary ?? false;

    const stack: ContainerFrame[] = [];
    let emitted = 0;

    const assignValue = (
      val: unknown,
      controller: TransformStreamDefaultController<T>,
    ): void => {
      const top = stack[stack.length - 1];
      if (!top) {
        if (emitted === 0 || multiple) {
          emitted++;
          controller.enqueue(val as T);
        }
        return;
      }
      if (top.kind === "map") {
        if (top.pendingKey !== null) {
          top.obj[top.pendingKey] = val;
          top.pendingKey = null;
        }
      }
      else if (top.kind === "array") {
        top.arr.push(val);
      }
      else {
        top.scope = val as Record<string, unknown>;
      }
    };

    super({
      transform(event, controller) {
        switch (event.name) {
          case "startDocument":
          case "endDocument":
            break;

          case "startMap":
            stack.push({ kind: "map", obj: {}, pendingKey: null });
            break;

          case "endMap": {
            const frame = stack.pop();
            if (frame && frame.kind === "map") {
              assignValue(frame.obj, controller);
            }
            break;
          }

          case "startArray":
            stack.push({ kind: "array", arr: [] });
            break;

          case "endArray": {
            const frame = stack.pop();
            if (frame && frame.kind === "array") {
              assignValue(frame.arr, controller);
            }
            break;
          }

          case "key": {
            const top = stack[stack.length - 1];
            if (top && top.kind === "map") {
              top.pendingKey = event.value;
            }
            break;
          }

          case "valueDouble":
          case "valueString":
          case "valueBoolean":
          case "valueInt32":
          case "valueInt64":
            assignValue(event.value, controller);
            break;

          case "valueBinary":
            if (promoteBinary && event.subtype === BSON_BINARY_SUBTYPE.GENERIC) {
              assignValue(event.value, controller);
            }
            else {
              assignValue(new BSONBinary(event.value, event.subtype), controller);
            }
            break;

          case "valueUndefined":
            assignValue(undefined, controller);
            break;

          case "valueObjectId":
            assignValue(new BSONObjectId(event.value), controller);
            break;

          case "valueDateTime":
            assignValue(new Date(Number(event.value)), controller);
            break;

          case "valueNull":
            assignValue(null, controller);
            break;

          case "valueRegExp": {
            const re = new BSONRegExp(event.pattern, event.options);
            assignValue(promoteRegExp ? re.toRegExp() : re, controller);
            break;
          }

          case "valueDBPointer":
            assignValue(new BSONDBPointer(event.namespace, new BSONObjectId(event.oid)), controller);
            break;

          case "valueJavaScript":
            assignValue(new BSONCode(event.code), controller);
            break;

          case "valueSymbol":
            assignValue(new BSONSymbol(event.value), controller);
            break;

          case "startCodeWithScope":
            stack.push({ kind: "codeWithScope", code: event.code });
            break;

          case "endCodeWithScope": {
            const frame = stack.pop();
            if (frame && frame.kind === "codeWithScope") {
              assignValue(new BSONCode(frame.code, frame.scope), controller);
            }
            break;
          }

          case "valueTimestamp":
            assignValue(new BSONTimestamp(event.t, event.i), controller);
            break;

          case "valueDecimal128":
            assignValue(new BSONDecimal128(event.value), controller);
            break;

          case "valueMinKey":
            assignValue(new BSONMinKey(), controller);
            break;

          case "valueMaxKey":
            assignValue(new BSONMaxKey(), controller);
            break;
        }
      },
    });
  }
}
