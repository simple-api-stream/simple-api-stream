import { events as jsonEvents, type eventInterfaces as jsonEventInterfaces } from "@simple-api-stream/json";
import type { SACBEventInterface } from "../event-interface/index.js";

type SAJEventInterface = jsonEventInterfaces.SAJEventInterface;

/**
 * Error thrown by `SACBToSAJTransformStream` when encountering CBOR constructs that cannot be converted under the active options.
 */
export class SACBToSAJTransformStreamError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "SACBToSAJTransformStreamError";
  }
}

/**
 * Configuration options for `SACBToSAJTransformStream`.
 */
export type SACBToSAJTransformStreamOptions = {
  /** Forward `startDocument` / `endDocument` events (default: `true`). */
  makeDocument?: boolean
  /**
   * How CBOR byte strings (`Uint8Array`) are converted to JSON:
   * - `"base64url"` (default, RFC 8949 Section 6.1): unpadded base64url string
   * - `"base64"`: standard base64 string
   * - `"hex"`: lowercase hexadecimal string
   * - `"array"`: JSON array of byte numbers (`0..255`)
   */
  bytesEncoding?: "base64url" | "base64" | "hex" | "array"
  /**
   * How non-finite floats (`NaN`, `Infinity`, `-Infinity`) are converted:
   * - `"null"` (default, RFC 8949 Section 6.1)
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
   * How CBOR `undefined` values are converted:
   * - `"null"` (default)
   * - `"throw"`
   */
  undefinedMode?: "null" | "throw"
  /**
   * How non-string CBOR map keys are handled:
   * - `"stringify"` (default): converts scalar keys (`integer`, `float`, `boolean`, `null`, `undefined`, `bytes`, `simple`) to strings
   * - `"throw"`: throws `SACBToSAJTransformStreamError`
   */
  nonStringKey?: "stringify" | "throw"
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
 * A `TransformStream` that streams SACB (Simple API for CBOR) events directly into
 * SAJ (Simple API for JSON) events in O(depth) memory.
 */
export class SACBToSAJTransformStream extends TransformStream<SACBEventInterface, SAJEventInterface> {
  constructor(options?: SACBToSAJTransformStreamOptions) {
    const makeDocument = options?.makeDocument ?? true;
    const bytesEncoding = options?.bytesEncoding ?? "base64url";
    const nonFiniteNumber = options?.nonFiniteNumber ?? "null";
    const bigintMode = options?.bigintMode ?? "string";
    const undefinedMode = options?.undefinedMode ?? "null";
    const nonStringKey = options?.nonStringKey ?? "stringify";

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

    super({
      transform: (event, controller) => {
        switch (event.name) {
          case "startDocument":
            if (makeDocument) controller.enqueue(new jsonEvents.StartDocumentEvent());
            return;
          case "endDocument":
            if (makeDocument) controller.enqueue(new jsonEvents.EndDocumentEvent());
            return;
          case "error":
            controller.enqueue(new jsonEvents.ErrorEvent(event.error));
            return;
          case "tag":
            // Tags have no direct JSON representation; ignored in streaming conversion.
            return;
          case "startArray":
            if (isExpectingMapKey()) {
              throw new SACBToSAJTransformStreamError("CBOR array cannot be used as a JSON object key");
            }
            stack.push({ kind: "array" });
            controller.enqueue(new jsonEvents.StartArrayEvent());
            return;
          case "endArray":
            stack.pop();
            controller.enqueue(new jsonEvents.EndArrayEvent());
            advanceAfterValue();
            return;
          case "startMap":
            if (isExpectingMapKey()) {
              throw new SACBToSAJTransformStreamError("CBOR map cannot be used as a JSON object key");
            }
            stack.push({ kind: "map", expectValue: false });
            controller.enqueue(new jsonEvents.StartObjectEvent());
            return;
          case "endMap":
            stack.pop();
            controller.enqueue(new jsonEvents.EndObjectEvent());
            advanceAfterValue();
            return;
          case "value": {
            if (isExpectingMapKey()) {
              let keyStr: string;
              if (event.type === "string") {
                keyStr = event.value;
              }
              else if (nonStringKey === "throw") {
                throw new SACBToSAJTransformStreamError(`Non-string CBOR map key of type "${event.type}" is not allowed`);
              }
              else if (event.type === "bytes") {
                keyStr = bytesEncoding === "hex"
                  ? bytesToHex(event.value)
                  : bytesToBase64(event.value, bytesEncoding !== "base64");
              }
              else {
                keyStr = String(event.value);
              }
              controller.enqueue(new jsonEvents.KeyEvent(keyStr));
              advanceAfterValue();
              return;
            }

            switch (event.type) {
              case "integer":
                if (typeof event.value === "bigint") {
                  if (bigintMode === "throw") {
                    throw new SACBToSAJTransformStreamError(`BigInt value ${event.value.toString()} cannot be represented in JSON`);
                  }
                  if (bigintMode === "number") {
                    controller.enqueue(new jsonEvents.ValueNumberEvent("number", Number(event.value)));
                  }
                  else {
                    controller.enqueue(new jsonEvents.ValueStringEvent("string", event.value.toString()));
                  }
                }
                else {
                  controller.enqueue(new jsonEvents.ValueNumberEvent("number", event.value));
                }
                break;
              case "float":
                if (!Number.isFinite(event.value)) {
                  if (nonFiniteNumber === "throw") {
                    throw new SACBToSAJTransformStreamError(`Non-finite float ${event.value} cannot be represented in JSON`);
                  }
                  if (nonFiniteNumber === "string") {
                    controller.enqueue(new jsonEvents.ValueStringEvent("string", String(event.value)));
                  }
                  else {
                    controller.enqueue(new jsonEvents.ValueNullEvent("null"));
                  }
                }
                else {
                  controller.enqueue(new jsonEvents.ValueNumberEvent("number", event.value));
                }
                break;
              case "string":
                controller.enqueue(new jsonEvents.ValueStringEvent("string", event.value));
                break;
              case "bytes":
                if (bytesEncoding === "array") {
                  controller.enqueue(new jsonEvents.StartArrayEvent());
                  for (let i = 0; i < event.value.length; i++) {
                    controller.enqueue(new jsonEvents.ValueNumberEvent("number", event.value[i]));
                  }
                  controller.enqueue(new jsonEvents.EndArrayEvent());
                }
                else if (bytesEncoding === "hex") {
                  controller.enqueue(new jsonEvents.ValueStringEvent("string", bytesToHex(event.value)));
                }
                else {
                  controller.enqueue(new jsonEvents.ValueStringEvent("string", bytesToBase64(event.value, bytesEncoding === "base64url")));
                }
                break;
              case "boolean":
                controller.enqueue(new jsonEvents.ValueBooleanEvent("boolean", event.value));
                break;
              case "null":
                controller.enqueue(new jsonEvents.ValueNullEvent("null"));
                break;
              case "undefined":
                if (undefinedMode === "throw") {
                  throw new SACBToSAJTransformStreamError("CBOR undefined cannot be represented in JSON");
                }
                controller.enqueue(new jsonEvents.ValueNullEvent("null"));
                break;
              case "simple":
                controller.enqueue(new jsonEvents.ValueNumberEvent("number", event.value));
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
