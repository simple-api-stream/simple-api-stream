import type { SACBEventInterface } from "./event-interface/index.js";
import { bytesToBigint } from "./utils/index.js";

/**
 * Error thrown by `EventToObjectTransformStream` when encountering an invalid SACB event sequence.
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
 * Wrapper representing a CBOR tagged value when no tag decoder is applied (or `preserveUnknownTags: true`).
 */
export class CBORTaggedValue<T = unknown> {
  tag: number | bigint;
  value: T;

  /**
   * @param tag CBOR semantic tag number.
   * @param value Decoded value associated with the tag.
   */
  constructor(tag: number | bigint, value: T) {
    this.tag = tag;
    this.value = value;
  }
}

/**
 * Wrapper representing an unassigned CBOR simple value (Major Type 7, 0..19 or 32..255).
 */
export class CBORSimpleValue {
  value: number;

  /**
   * @param value CBOR simple value code (0..19 or 32..255).
   */
  constructor(value: number) {
    this.value = value;
  }
}

/**
 * Custom decoder function for a CBOR semantic tag.
 */
export type CBORTagDecoder = (value: unknown, tag: number | bigint) => unknown;

/**
 * Configuration options for `EventToObjectTransformStream`.
 */
export type EventToObjectTransformStreamOptions = {
  /**
   * How CBOR maps are materialized into JavaScript values:
   * - `"auto"` (default): plain object when all keys are strings, upgraded to `Map` if a non-string key appears
   * - `"object"`: always plain object (non-string keys are coerced via `String(key)`)
   * - `"map"`: always `Map<unknown, unknown>`
   */
  mapMode?: "auto" | "object" | "map"
  /**
   * Controls semantic tag decoding:
   * - `true` (default): enables built-in RFC 8949 decoders for Tags 0 & 1 (`Date`) and Tags 2 & 3 (`bigint`)
   * - `false`: disables built-in decoders (tags are unwrapped unless `preserveUnknownTags` is `true`)
   * - `Record<number | string, CBORTagDecoder>` or `ReadonlyMap<number | bigint, CBORTagDecoder>`: custom decoders merged on top of built-ins (supports 64-bit `bigint` tags)
   */
  tags?: boolean | Record<number | string, CBORTagDecoder> | ReadonlyMap<number | bigint, CBORTagDecoder>
  /**
   * When `true`, tags without a matching decoder are wrapped in `CBORTaggedValue` instead of passing through the inner value (default: `false`).
   */
  preserveUnknownTags?: boolean
  /**
   * When `true`, allows multiple top-level documents (CBOR sequences) to be emitted (default: `false`).
   * When `false`, throws if more than one top-level value is received.
   */
  multiple?: boolean
};

const BUILTIN_TAG_DECODERS: Record<number, CBORTagDecoder> = {
  0: (value) => {
    if (typeof value === "string") return new Date(value);
    return value;
  },
  1: (value) => {
    if (typeof value === "number" || typeof value === "bigint") {
      return new Date(Number(value) * 1000);
    }
    return value;
  },
  2: (value) => {
    if (value instanceof Uint8Array) return bytesToBigint(value);
    return value;
  },
  3: (value) => {
    if (value instanceof Uint8Array) return -1n - bytesToBigint(value);
    return value;
  },
};

type BuildFrame =
  | { kind: "array", items: unknown[], tags: (number | bigint)[] }
  | {
    kind: "map"
    entries: [unknown, unknown][]
    allStringKeys: boolean
    hasKey: boolean
    currentKey: unknown
    tags: (number | bigint)[]
  };

/**
 * A `TransformStream` that reconstructs JavaScript values of type `T` from a stream of SACB events.
 */
export class EventToObjectTransformStream<T = unknown> extends TransformStream<SACBEventInterface, T> {
  /**
   * @param options Configuration options for the transform stream.
   */
  constructor(options: EventToObjectTransformStreamOptions = {}) {
    const mapMode = options.mapMode ?? "auto";
    const preserveUnknownTags = options.preserveUnknownTags ?? false;
    const multiple = options.multiple ?? false;

    const tagDecoders = new Map<number | bigint | string, CBORTagDecoder>();
    if (options.tags !== false) {
      for (const [k, fn] of Object.entries(BUILTIN_TAG_DECODERS)) {
        tagDecoders.set(k, fn);
      }
      const tagsOpt = options.tags;
      if (tagsOpt instanceof Map) {
        for (const [k, fn] of (tagsOpt as ReadonlyMap<number | bigint, CBORTagDecoder>).entries()) {
          tagDecoders.set(k, fn);
        }
      }
      else if (typeof tagsOpt === "object") {
        for (const [k, fn] of Object.entries(tagsOpt as Record<string, CBORTagDecoder>)) {
          tagDecoders.set(k, fn);
        }
      }
    }

    const stack: BuildFrame[] = [];
    let pendingTags: (number | bigint)[] = [];
    let emittedCount = 0;

    const applyTags = (value: unknown, tags: (number | bigint)[]): unknown => {
      let current = value;
      for (let i = tags.length - 1; i >= 0; i--) {
        const tag = tags[i];
        const decoder = tagDecoders.get(tag) ?? tagDecoders.get(String(tag));
        if (decoder) {
          current = decoder(current, tag);
        }
        else if (preserveUnknownTags) {
          current = new CBORTaggedValue(tag, current);
        }
      }
      return current;
    };

    const pushValue = (value: unknown, controller: TransformStreamDefaultController<T>) => {
      const top = stack[stack.length - 1];
      if (!top) {
        if (!multiple && emittedCount > 0) {
          throw new EventToObjectTransformStreamError("Multiple top-level CBOR values are not allowed when multiple is false");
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
            if (stack.length > 0 || pendingTags.length > 0) {
              throw new EventToObjectTransformStreamError("Unexpected startDocument inside open container");
            }
            return;
          case "endDocument":
            if (stack.length > 0 || pendingTags.length > 0) {
              throw new EventToObjectTransformStreamError("Unexpected endDocument with unclosed container or dangling tag");
            }
            return;
          case "error":
            throw new EventToObjectTransformStreamError("Received SACB error event", { cause: event.error });
          case "tag":
            pendingTags.push(event.tag);
            return;
          case "startArray": {
            const tags = pendingTags;
            pendingTags = [];
            stack.push({ kind: "array", items: [], tags });
            return;
          }
          case "endArray": {
            if (pendingTags.length > 0) {
              throw new EventToObjectTransformStreamError("Dangling tag before endArray");
            }
            const top = stack.pop();
            if (top?.kind !== "array") {
              throw new EventToObjectTransformStreamError("Unexpected endArray without matching startArray");
            }
            pushValue(applyTags(top.items, top.tags), controller);
            return;
          }
          case "startMap": {
            const tags = pendingTags;
            pendingTags = [];
            stack.push({
              kind: "map",
              entries: [],
              allStringKeys: true,
              hasKey: false,
              currentKey: undefined,
              tags,
            });
            return;
          }
          case "endMap": {
            if (pendingTags.length > 0) {
              throw new EventToObjectTransformStreamError("Dangling tag before endMap");
            }
            const top = stack.pop();
            if (top?.kind !== "map") {
              throw new EventToObjectTransformStreamError("Unexpected endMap without matching startMap");
            }
            if (top.hasKey) {
              throw new EventToObjectTransformStreamError("Incomplete map entry before endMap");
            }
            const materialized = materializeMap(top.entries, top.allStringKeys);
            pushValue(applyTags(materialized, top.tags), controller);
            return;
          }
          case "value": {
            const tags = pendingTags;
            pendingTags = [];
            const raw = event.type === "simple" ? new CBORSimpleValue(event.value) : event.value;
            pushValue(applyTags(raw, tags), controller);
            return;
          }
        }
      },
      flush: () => {
        if (stack.length > 0 || pendingTags.length > 0) {
          throw new EventToObjectTransformStreamError("Incomplete CBOR structure at end of stream");
        }
      },
    });
  }
}
