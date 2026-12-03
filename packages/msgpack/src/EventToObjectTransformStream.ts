import type { SAMPEventInterface } from "./event-interface/index.js";
import { decodeTimestamp } from "./utils/index.js";

/**
 * Error thrown by `EventToObjectTransformStream` when encountering an invalid SAMP event sequence.
 */
export class EventToObjectTransformStreamError extends Error {
  /**
   * @param message Human-readable error description.
   * @param options Standard `ErrorOptions` (e.g. `cause`).
   */
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "EventToObjectTransformStreamError";
  }
}

/**
 * Wrapper representing a MessagePack extension (`ext`) value when no extension decoder handles it.
 */
export class MsgPackExtValue {
  extType: number;
  data: Uint8Array;

  /**
   * @param extType MessagePack extension type code (`-128..127`).
   * @param data Raw extension payload bytes.
   */
  constructor(extType: number, data: Uint8Array) {
    this.extType = extType;
    this.data = data;
  }
}

/**
 * Custom decoder function for a MessagePack extension type (`-128..127`).
 */
export type MsgPackExtDecoder = (data: Uint8Array, extType: number) => unknown;

/**
 * Configuration options for `EventToObjectTransformStream`.
 */
export type EventToObjectTransformStreamOptions = {
  /**
   * How MessagePack maps are materialized into JavaScript values:
   * - `"auto"` (default): plain object when all keys are strings, upgraded to `Map` if a non-string key appears
   * - `"object"`: always plain object (non-string keys are coerced via `String(key)`)
   * - `"map"`: always `Map<unknown, unknown>`
   */
  mapMode?: "auto" | "object" | "map"
  /**
   * Controls MessagePack extension decoding:
   * - `true` (default): enables built-in Timestamp extension (`extType: -1` → `Date`)
   * - `false`: disables built-in extension decoders (returns `MsgPackExtValue`)
   * - `Record<number, MsgPackExtDecoder>`: custom decoders merged on top of built-ins
   */
  extensions?: boolean | Record<number, MsgPackExtDecoder>
  /**
   * When `true`, allows multiple top-level documents to be emitted (default: `false`).
   * When `false`, throws if more than one top-level value is received.
   */
  multiple?: boolean
};

const BUILTIN_EXT_DECODERS: Record<number, MsgPackExtDecoder> = {
  [-1]: (data, extType) => decodeTimestamp(data) ?? new MsgPackExtValue(extType, data),
};

type BuildFrame =
  | { kind: "array", items: unknown[] }
  | {
    kind: "map"
    entries: [unknown, unknown][]
    allStringKeys: boolean
    hasKey: boolean
    currentKey: unknown
  };

/**
 * A `TransformStream` that reconstructs JavaScript values of type `T` from a stream of SAMP events.
 */
export class EventToObjectTransformStream<T = unknown> extends TransformStream<SAMPEventInterface, T> {
  /**
   * @param options Configuration options for the transform stream.
   */
  constructor(options: EventToObjectTransformStreamOptions = {}) {
    const mapMode = options.mapMode ?? "auto";
    const multiple = options.multiple ?? false;

    const extDecoders: Record<number, MsgPackExtDecoder> = options.extensions === false
      ? {}
      : typeof options.extensions === "object"
        ? { ...BUILTIN_EXT_DECODERS, ...options.extensions }
        : BUILTIN_EXT_DECODERS;

    const stack: BuildFrame[] = [];
    let emittedCount = 0;

    const pushValue = (value: unknown, controller: TransformStreamDefaultController<T>) => {
      const top = stack[stack.length - 1];
      if (!top) {
        if (!multiple && emittedCount > 0) {
          throw new EventToObjectTransformStreamError("Multiple top-level MessagePack values are not allowed when multiple is false");
        }
        emittedCount += 1;
        controller.enqueue(value as T);
        return;
      }
      if (top.kind === "array") {
        top.items.push(value);
      }
      else if (!top.hasKey) {
        top.currentKey = value;
        top.hasKey = true;
        if (typeof value !== "string") {
          top.allStringKeys = false;
        }
      }
      else {
        top.entries.push([top.currentKey, value]);
        top.hasKey = false;
        top.currentKey = undefined;
      }
    };

    const materializeMap = (entries: [unknown, unknown][], allStringKeys: boolean): unknown => {
      if (mapMode === "map" || (mapMode === "auto" && !allStringKeys)) {
        return new Map(entries);
      }
      const obj: Record<string, unknown> = {};
      for (const [k, v] of entries) {
        const key = typeof k === "string" ? k : String(k);
        Reflect.defineProperty(obj, key, {
          value: v,
          enumerable: true,
          writable: true,
          configurable: true,
        });
      }
      return obj;
    };

    super({
      transform: (event, controller) => {
        switch (event.name) {
          case "startDocument":
            if (stack.length > 0) {
              throw new EventToObjectTransformStreamError("Unexpected startDocument inside open container");
            }
            return;
          case "endDocument":
            if (stack.length > 0) {
              throw new EventToObjectTransformStreamError("Unexpected endDocument with unclosed container");
            }
            return;
          case "error":
            throw new EventToObjectTransformStreamError("Received SAMP error event", { cause: event.error });
          case "startArray":
            stack.push({ kind: "array", items: [] });
            return;
          case "endArray": {
            const top = stack.pop();
            if (top?.kind !== "array") {
              throw new EventToObjectTransformStreamError("Unexpected endArray without matching startArray");
            }
            pushValue(top.items, controller);
            return;
          }
          case "startMap":
            stack.push({
              kind: "map",
              entries: [],
              allStringKeys: true,
              hasKey: false,
              currentKey: undefined,
            });
            return;
          case "endMap": {
            const top = stack.pop();
            if (top?.kind !== "map") {
              throw new EventToObjectTransformStreamError("Unexpected endMap without matching startMap");
            }
            if (top.hasKey) {
              throw new EventToObjectTransformStreamError("Incomplete map entry before endMap");
            }
            pushValue(materializeMap(top.entries, top.allStringKeys), controller);
            return;
          }
          case "value": {
            if (event.type === "ext") {
              const decoder = extDecoders[event.extType];
              const decoded = decoder
                ? decoder(event.value, event.extType)
                : new MsgPackExtValue(event.extType, event.value);
              pushValue(decoded, controller);
              return;
            }
            pushValue(event.value, controller);
            return;
          }
        }
      },
      flush: () => {
        if (stack.length > 0) {
          throw new EventToObjectTransformStreamError("Incomplete MessagePack structure at end of stream");
        }
      },
    });
  }
}
