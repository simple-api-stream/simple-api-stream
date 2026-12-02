import type { StreamEvent as SAJEvent } from "@simple-api-stream/json";
import {
  EndArrayEvent,
  EndDocumentEvent,
  EndMapEvent,
  KeyEvent,
  StartArrayEvent,
  StartDocumentEvent,
  StartMapEvent,
  ValueBooleanEvent,
  ValueDoubleEvent,
  ValueInt32Event,
  ValueNullEvent,
  ValueStringEvent,
} from "../event/index.js";
import type { SABEventInterface } from "../event-interface/index.js";
import { BSONDecimal128, BSONObjectId } from "../values.js";

/**
 * MongoDB Extended JSON v2 formatting mode for `BSONEventToJSONEventTransformStream`.
 */
export type ExtendedJSONMode = "relaxed" | "canonical";

/**
 * Configuration options for `BSONEventToJSONEventTransformStream`.
 */
export type BSONEventToJSONEventTransformStreamOptions = {
  /** Extended JSON v2 output mode: `"relaxed"` (default) or `"canonical"`. */
  mode?: ExtendedJSONMode
};

const MAX_RELAXED_DATE_MS = 253402300799999n; // 9999-12-31T23:59:59.999Z
const INT32_MIN = -2147483648;
const INT32_MAX = 2147483647;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary);
}

function emitWrappedString(
  controller: TransformStreamDefaultController<SAJEvent>,
  key: string,
  value: string,
): void {
  controller.enqueue({ name: "startMap" });
  controller.enqueue({ name: "key", key });
  controller.enqueue({ name: "value", type: "string", value });
  controller.enqueue({ name: "endMap" });
}

/**
 * Streams SAB (BSON) events into SAJ (JSON) events following MongoDB Extended JSON v2
 * (`"relaxed"` or `"canonical"` mode).
 */
export class BSONEventToJSONEventTransformStream extends TransformStream<SABEventInterface, SAJEvent> {
  constructor(options?: BSONEventToJSONEventTransformStreamOptions) {
    const mode = options?.mode ?? "relaxed";

    super({
      transform(event, controller) {
        switch (event.name) {
          case "startDocument":
            controller.enqueue({ name: "startDocument", kind: "json" });
            break;

          case "endDocument":
            controller.enqueue({ name: "endDocument" });
            break;

          case "startMap":
            controller.enqueue({ name: "startMap" });
            break;

          case "endMap":
            controller.enqueue({ name: "endMap" });
            break;

          case "startArray":
            controller.enqueue({ name: "startArray" });
            break;

          case "endArray":
            controller.enqueue({ name: "endArray" });
            break;

          case "key":
            controller.enqueue({ name: "key", key: event.value });
            break;

          case "valueDouble": {
            const v = event.value;
            if (!Number.isFinite(v)) {
              const s = Number.isNaN(v) ? "NaN" : (v > 0 ? "Infinity" : "-Infinity");
              emitWrappedString(controller, "$numberDouble", s);
            }
            else if (mode === "canonical") {
              emitWrappedString(controller, "$numberDouble", Object.is(v, -0) ? "-0.0" : String(v));
            }
            else {
              controller.enqueue({ name: "value", type: "number", value: v });
            }
            break;
          }

          case "valueString":
            controller.enqueue({ name: "value", type: "string", value: event.value });
            break;

          case "valueBinary":
            controller.enqueue({ name: "startMap" });
            controller.enqueue({ name: "key", key: "$binary" });
            controller.enqueue({ name: "startMap" });
            controller.enqueue({ name: "key", key: "base64" });
            controller.enqueue({ name: "value", type: "string", value: bytesToBase64(event.value) });
            controller.enqueue({ name: "key", key: "subType" });
            controller.enqueue({ name: "value", type: "string", value: event.subtype.toString(16).padStart(2, "0") });
            controller.enqueue({ name: "endMap" });
            controller.enqueue({ name: "endMap" });
            break;

          case "valueUndefined":
            controller.enqueue({ name: "startMap" });
            controller.enqueue({ name: "key", key: "$undefined" });
            controller.enqueue({ name: "value", type: "boolean", value: true });
            controller.enqueue({ name: "endMap" });
            break;

          case "valueObjectId":
            emitWrappedString(controller, "$oid", new BSONObjectId(event.value).toHexString());
            break;

          case "valueBoolean":
            controller.enqueue({ name: "value", type: "boolean", value: event.value });
            break;

          case "valueDateTime":
            controller.enqueue({ name: "startMap" });
            controller.enqueue({ name: "key", key: "$date" });
            if (mode === "relaxed" && event.value >= 0n && event.value <= MAX_RELAXED_DATE_MS) {
              controller.enqueue({ name: "value", type: "string", value: new Date(Number(event.value)).toISOString() });
            }
            else {
              emitWrappedString(controller, "$numberLong", event.value.toString());
            }
            controller.enqueue({ name: "endMap" });
            break;

          case "valueNull":
            controller.enqueue({ name: "value", type: "null", value: null });
            break;

          case "valueRegExp":
            controller.enqueue({ name: "startMap" });
            controller.enqueue({ name: "key", key: "$regularExpression" });
            controller.enqueue({ name: "startMap" });
            controller.enqueue({ name: "key", key: "pattern" });
            controller.enqueue({ name: "value", type: "string", value: event.pattern });
            controller.enqueue({ name: "key", key: "options" });
            controller.enqueue({ name: "value", type: "string", value: event.options });
            controller.enqueue({ name: "endMap" });
            controller.enqueue({ name: "endMap" });
            break;

          case "valueDBPointer":
            controller.enqueue({ name: "startMap" });
            controller.enqueue({ name: "key", key: "$dbPointer" });
            controller.enqueue({ name: "startMap" });
            controller.enqueue({ name: "key", key: "$ref" });
            controller.enqueue({ name: "value", type: "string", value: event.namespace });
            controller.enqueue({ name: "key", key: "$id" });
            emitWrappedString(controller, "$oid", new BSONObjectId(event.oid).toHexString());
            controller.enqueue({ name: "endMap" });
            controller.enqueue({ name: "endMap" });
            break;

          case "valueJavaScript":
            emitWrappedString(controller, "$code", event.code);
            break;

          case "valueSymbol":
            emitWrappedString(controller, "$symbol", event.value);
            break;

          case "startCodeWithScope":
            controller.enqueue({ name: "startMap" });
            controller.enqueue({ name: "key", key: "$code" });
            controller.enqueue({ name: "value", type: "string", value: event.code });
            controller.enqueue({ name: "key", key: "$scope" });
            break;

          case "endCodeWithScope":
            controller.enqueue({ name: "endMap" });
            break;

          case "valueInt32":
            if (mode === "canonical") {
              emitWrappedString(controller, "$numberInt", String(event.value));
            }
            else {
              controller.enqueue({ name: "value", type: "number", value: event.value });
            }
            break;

          case "valueTimestamp":
            controller.enqueue({ name: "startMap" });
            controller.enqueue({ name: "key", key: "$timestamp" });
            controller.enqueue({ name: "startMap" });
            controller.enqueue({ name: "key", key: "t" });
            controller.enqueue({ name: "value", type: "number", value: event.t });
            controller.enqueue({ name: "key", key: "i" });
            controller.enqueue({ name: "value", type: "number", value: event.i });
            controller.enqueue({ name: "endMap" });
            controller.enqueue({ name: "endMap" });
            break;

          case "valueInt64":
            if (mode === "canonical" || event.value < BigInt(Number.MIN_SAFE_INTEGER) || event.value > BigInt(Number.MAX_SAFE_INTEGER)) {
              emitWrappedString(controller, "$numberLong", event.value.toString());
            }
            else {
              controller.enqueue({ name: "value", type: "number", value: Number(event.value) });
            }
            break;

          case "valueDecimal128":
            emitWrappedString(controller, "$numberDecimal", new BSONDecimal128(event.value).toString());
            break;

          case "valueMinKey":
            controller.enqueue({ name: "startMap" });
            controller.enqueue({ name: "key", key: "$minKey" });
            controller.enqueue({ name: "value", type: "number", value: 1 });
            controller.enqueue({ name: "endMap" });
            break;

          case "valueMaxKey":
            controller.enqueue({ name: "startMap" });
            controller.enqueue({ name: "key", key: "$maxKey" });
            controller.enqueue({ name: "value", type: "number", value: 1 });
            controller.enqueue({ name: "endMap" });
            break;
        }
      },
    });
  }
}

/**
 * Streams SAJ (JSON) events into SAB (BSON) events in O(1) memory.
 */
export class JSONEventToBSONEventTransformStream extends TransformStream<SAJEvent, SABEventInterface> {
  constructor() {
    super({
      transform(event, controller) {
        switch (event.name) {
          case "startDocument":
            controller.enqueue(new StartDocumentEvent());
            break;
          case "endDocument":
            controller.enqueue(new EndDocumentEvent());
            break;
          case "startMap":
            controller.enqueue(new StartMapEvent());
            break;
          case "endMap":
            controller.enqueue(new EndMapEvent());
            break;
          case "startArray":
            controller.enqueue(new StartArrayEvent());
            break;
          case "endArray":
            controller.enqueue(new EndArrayEvent());
            break;
          case "key":
            controller.enqueue(new KeyEvent(event.key));
            break;
          case "value":
            if (event.type === "string") {
              controller.enqueue(new ValueStringEvent(event.value));
            }
            else if (event.type === "boolean") {
              controller.enqueue(new ValueBooleanEvent(event.value));
            }
            else if (event.type === "null") {
              controller.enqueue(new ValueNullEvent());
            }
            else if (
              Number.isInteger(event.value)
              && !Object.is(event.value, -0)
              && event.value >= INT32_MIN
              && event.value <= INT32_MAX
            ) {
              controller.enqueue(new ValueInt32Event(event.value));
            }
            else {
              controller.enqueue(new ValueDoubleEvent(event.value));
            }
            break;
          case "comment":
            break;
        }
      },
    });
  }
}
