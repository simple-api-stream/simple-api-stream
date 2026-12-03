import type { StreamEvent as SAJEventInterface } from "@simple-api-stream/json";
import type { SAMPEventInterface } from "../event-interface/index.js";
import { decodeTimestamp } from "../utils/index.js";

/**
 * Error thrown by `MsgPackEventToJSONEventTransformStream` when encountering MessagePack constructs that cannot be converted under the active options.
 */
export class MsgPackEventToJSONEventTransformStreamError extends Error {
  /**
   * @param message Human-readable error description.
   * @param options Standard `ErrorOptions` (e.g. `cause`).
   */
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "MsgPackEventToJSONEventTransformStreamError";
  }
}

/**
 * Configuration options for `MsgPackEventToJSONEventTransformStream`.
 */
export type MsgPackEventToJSONEventTransformStreamOptions = {
  /** Forward `startDocument` / `endDocument` events (default: `true`). */
  makeDocument?: boolean
  /**
   * How MessagePack binary (`bin`) values are converted to JSON:
   * - `"base64url"` (default): unpadded base64url string
   * - `"base64"`: standard base64 string
   * - `"hex"`: lowercase hexadecimal string
   * - `"array"`: JSON array of byte numbers (`0..255`)
   */
  bytesEncoding?: "base64url" | "base64" | "hex" | "array"
  /**
   * How non-finite floats (`NaN`, `Infinity`, `-Infinity`) are converted:
   * - `"null"` (default)
   * - `"string"`
   * - `"throw"`
   */
  nonFiniteNumber?: "null" | "string" | "throw"
  /**
   * How `bigint` integers (outside JS safe integer range) are converted:
   * - `"string"` (default)
   * - `"number"` (may lose precision)
   * - `"throw"`
   */
  bigintMode?: "string" | "number" | "throw"
  /**
   * How non-string MessagePack map keys are handled:
   * - `"stringify"` (default)
   * - `"throw"`
   */
  nonStringKey?: "stringify" | "throw"
  /**
   * How MessagePack `ext` values are converted:
   * - `"object"` (default): Timestamp (`extType === -1`) becomes an ISO 8601 string; other `ext` values become `{ extType, data }`
   * - `"bytes"`: emits only the encoded `data` payload
   * - `"throw"`: throws `MsgPackEventToJSONEventTransformStreamError`
   */
  extMode?: "object" | "bytes" | "throw"
};

function bytesToBase64(bytes: Uint8Array, urlSafe: boolean): string {
  const alphabet = urlSafe
    ? "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
    : "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  let i = 0;
  for (; i + 2 < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    out += alphabet[(n >> 18) & 63] + alphabet[(n >> 12) & 63] + alphabet[(n >> 6) & 63] + alphabet[n & 63];
  }
  const rem = bytes.length - i;
  if (rem === 1) {
    const n = bytes[i] << 16;
    out += alphabet[(n >> 18) & 63] + alphabet[(n >> 12) & 63];
    if (!urlSafe) out += "==";
  }
  else if (rem === 2) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8);
    out += alphabet[(n >> 18) & 63] + alphabet[(n >> 12) & 63] + alphabet[(n >> 6) & 63];
    if (!urlSafe) out += "=";
  }
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

type BridgeFrame =
  | { kind: "array" }
  | { kind: "map", expectValue: boolean };

/**
 * A `TransformStream` that streams SAMP (Simple API for MessagePack) events directly into
 * SAJ (Simple API for JSON) events in O(depth) memory.
 */
export class MsgPackEventToJSONEventTransformStream extends TransformStream<SAMPEventInterface, SAJEventInterface> {
  /**
   * @param options Configuration options for the transform stream.
   */
  constructor(options?: MsgPackEventToJSONEventTransformStreamOptions) {
    const makeDocument = options?.makeDocument ?? true;
    const bytesEncoding = options?.bytesEncoding ?? "base64url";
    const nonFiniteNumber = options?.nonFiniteNumber ?? "null";
    const bigintMode = options?.bigintMode ?? "string";
    const nonStringKey = options?.nonStringKey ?? "stringify";
    const extMode = options?.extMode ?? "object";

    const stack: BridgeFrame[] = [];

    const isExpectingMapKey = (): boolean => {
      const top = stack[stack.length - 1];
      return top?.kind === "map" && !top.expectValue;
    };

    const advanceAfterValue = () => {
      const top = stack[stack.length - 1];
      if (top?.kind === "map") {
        top.expectValue = !top.expectValue;
      }
    };

    const encodeBytesAsString = (bytes: Uint8Array): string =>
      bytesEncoding === "hex"
        ? bytesToHex(bytes)
        : bytesToBase64(bytes, bytesEncoding !== "base64");

    const emitBytes = (bytes: Uint8Array, controller: TransformStreamDefaultController<SAJEventInterface>) => {
      if (bytesEncoding === "array") {
        controller.enqueue({ name: "startArray" });
        for (let i = 0; i < bytes.length; i++) {
          controller.enqueue({ name: "value", type: "number", value: bytes[i] });
        }
        controller.enqueue({ name: "endArray" });
      }
      else {
        controller.enqueue({ name: "value", type: "string", value: encodeBytesAsString(bytes) });
      }
    };

    super({
      transform: (event, controller) => {
        switch (event.name) {
          case "startDocument":
            if (makeDocument) controller.enqueue({ name: "startDocument", kind: "json" });
            return;
          case "endDocument":
            if (makeDocument) controller.enqueue({ name: "endDocument" });
            return;
          case "error":
            controller.enqueue({ name: "error", error: event.error });
            return;
          case "startArray":
            if (isExpectingMapKey()) {
              throw new MsgPackEventToJSONEventTransformStreamError("MessagePack array cannot be used as a JSON object key");
            }
            stack.push({ kind: "array" });
            controller.enqueue({ name: "startArray" });
            return;
          case "endArray":
            stack.pop();
            controller.enqueue({ name: "endArray" });
            advanceAfterValue();
            return;
          case "startMap":
            if (isExpectingMapKey()) {
              throw new MsgPackEventToJSONEventTransformStreamError("MessagePack map cannot be used as a JSON object key");
            }
            stack.push({ kind: "map", expectValue: false });
            controller.enqueue({ name: "startMap" });
            return;
          case "endMap":
            stack.pop();
            controller.enqueue({ name: "endMap" });
            advanceAfterValue();
            return;
          case "value": {
            if (isExpectingMapKey()) {
              let keyStr: string;
              if (event.type === "string") {
                keyStr = event.value;
              }
              else if (nonStringKey === "throw") {
                throw new MsgPackEventToJSONEventTransformStreamError(`Non-string MessagePack map key of type "${event.type}" is not allowed`);
              }
              else if (event.type === "bytes" || event.type === "ext") {
                keyStr = encodeBytesAsString(event.value);
              }
              else {
                keyStr = String(event.value);
              }
              controller.enqueue({ name: "key", key: keyStr });
              advanceAfterValue();
              return;
            }

            switch (event.type) {
              case "integer":
                if (typeof event.value === "bigint") {
                  if (bigintMode === "throw") {
                    throw new MsgPackEventToJSONEventTransformStreamError(`BigInt value ${event.value.toString()} cannot be represented in JSON`);
                  }
                  if (bigintMode === "number") {
                    controller.enqueue({ name: "value", type: "number", value: Number(event.value) });
                  }
                  else {
                    controller.enqueue({ name: "value", type: "string", value: event.value.toString() });
                  }
                }
                else {
                  controller.enqueue({ name: "value", type: "number", value: event.value });
                }
                break;
              case "float":
                if (!Number.isFinite(event.value)) {
                  if (nonFiniteNumber === "throw") {
                    throw new MsgPackEventToJSONEventTransformStreamError(`Non-finite float ${event.value} cannot be represented in JSON`);
                  }
                  if (nonFiniteNumber === "string") {
                    controller.enqueue({ name: "value", type: "string", value: String(event.value) });
                  }
                  else {
                    controller.enqueue({ name: "value", type: "null", value: null });
                  }
                }
                else {
                  controller.enqueue({ name: "value", type: "number", value: event.value });
                }
                break;
              case "string":
                controller.enqueue({ name: "value", type: "string", value: event.value });
                break;
              case "bytes":
                emitBytes(event.value, controller);
                break;
              case "boolean":
                controller.enqueue({ name: "value", type: "boolean", value: event.value });
                break;
              case "null":
                controller.enqueue({ name: "value", type: "null", value: null });
                break;
              case "ext":
                if (extMode === "throw") {
                  throw new MsgPackEventToJSONEventTransformStreamError(`MessagePack ext (type ${event.extType}) cannot be represented in JSON`);
                }
                if (extMode === "bytes") {
                  emitBytes(event.value, controller);
                }
                else {
                  const ts = event.extType === -1 ? decodeTimestamp(event.value) : null;
                  if (ts !== null) {
                    controller.enqueue({ name: "value", type: "string", value: ts.toISOString() });
                  }
                  else {
                    controller.enqueue({ name: "startMap" });
                    controller.enqueue({ name: "key", key: "extType" });
                    controller.enqueue({ name: "value", type: "number", value: event.extType });
                    controller.enqueue({ name: "key", key: "data" });
                    emitBytes(event.value, controller);
                    controller.enqueue({ name: "endMap" });
                  }
                }
                break;
            }
            advanceAfterValue();
            return;
          }
        }
      },
    });
  }
}
