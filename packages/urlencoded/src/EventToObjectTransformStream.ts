import type { SAUEventInterface } from "./event-interface/index.js";

const skip = Symbol.for("EventToObjectTransformStream.skip");

/**
 * Default reconstructed `application/x-www-form-urlencoded` entry tuple (`[key, value]`).
 * Directly compatible with `new URLSearchParams(entries)`, `Object.fromEntries(entries)`, and `new Map(entries)`.
 */
export type UrlEncodedEntry = [key: string, value: string];

/**
 * Reconstructed plain object shape when `mode: "object"` and `duplicates: "auto"` (default).
 */
export type UrlEncodedObject = Record<string, string | string[]>;

/**
 * Output mode for `EventToObjectTransformStream`:
 * - `"entries"` (default): streams each `[key, value]` tuple (`UrlEncodedEntry`) or `mapEntry` result immediately with O(1) memory.
 * - `"urlSearchParams"`: emits one native `URLSearchParams` instance per document.
 * - `"object"`: emits one plain object per document according to `duplicates`.
 */
export type EventToObjectMode = "entries" | "urlSearchParams" | "object";

/**
 * Duplicate key strategy when `mode` is `"object"`:
 * - `"auto"` (default): single occurrence becomes `string`; repeated keys become `string[]`.
 * - `"array"`: every key maps to `string[]`.
 * - `"last"`: last value wins (`Record<string, string>`).
 * - `"first"`: first value wins (`Record<string, string>`).
 */
export type DuplicateKeyStrategy = "auto" | "array" | "last" | "first";

/**
 * Context passed to the `mapEntry` callback of `EventToObjectTransformStream` (`mode: "entries"`).
 */
export type EventToObjectEntryContext = {
  /** Decoded entry key. */
  key: string
  /** Decoded entry value. */
  value: string
  /** Whether an explicit `=` delimiter was present in the input (`true` for `a=1` and `a=`, `false` for bare `a`). */
  hasValue: boolean
  /** Zero-based index of the entry within the current document. */
  entryIndex: number
  /** Return this symbol from `mapEntry` to skip emitting the current entry. */
  skip: typeof skip
};

/**
 * Callback that maps a parsed URL-encoded entry into a custom JavaScript value (or `skip` to filter it out).
 */
export type EventToObjectEntryMapper<T> = (context: EventToObjectEntryContext) => T | typeof skip;

/** Options for default `"entries"` mode without a custom mapper. */
export type EventToObjectEntriesDefaultOptions = {
  mode?: "entries"
  mapEntry?: undefined
};

/** Options for `"entries"` mode with a custom `mapEntry` mapper. */
export type EventToObjectEntriesMappedOptions<T> = {
  mode?: "entries"
  mapEntry: EventToObjectEntryMapper<T>
};

/** Options for `"urlSearchParams"` mode. */
export type EventToObjectUrlSearchParamsOptions = {
  mode: "urlSearchParams"
};

/** Options for `"object"` mode with `duplicates: "auto"` (or omitted). */
export type EventToObjectAutoDuplicatesOptions = {
  mode: "object"
  duplicates?: "auto"
};

/** Options for `"object"` mode with `duplicates: "array"`. */
export type EventToObjectArrayDuplicatesOptions = {
  mode: "object"
  duplicates: "array"
};

/** Options for `"object"` mode with `duplicates: "last" | "first"`. */
export type EventToObjectSingleDuplicatesOptions = {
  mode: "object"
  duplicates: "last" | "first"
};

/**
 * Union of all valid configuration options for `EventToObjectTransformStream`.
 */
export type EventToObjectTransformStreamOptions<T = UrlEncodedEntry>
  = EventToObjectEntriesDefaultOptions
    | EventToObjectEntriesMappedOptions<T>
    | EventToObjectUrlSearchParamsOptions
    | EventToObjectAutoDuplicatesOptions
    | EventToObjectArrayDuplicatesOptions
    | EventToObjectSingleDuplicatesOptions;

/**
 * Error thrown by `EventToObjectTransformStream` when an invalid SAU event sequence or mapper error is encountered.
 */
export class EventToObjectTransformStreamError extends Error {
  /**
   * Creates a new `EventToObjectTransformStreamError`.
   *
   * @param message Human-readable error description.
   * @param options Standard `ErrorOptions` (such as `cause`).
   */
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "EventToObjectTransformStreamError";
  }
}

function entryToTuple({ key, value }: EventToObjectEntryContext): UrlEncodedEntry {
  return [key, value];
}

function setOwnProperty(target: Record<string, unknown>, key: string, value: unknown): void {
  Object.defineProperty(target, key, {
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  });
}

function hasOwn(target: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(target, key);
}

/**
 * Instance type of `EventToObjectTransformStream`.
 */
export type EventToObjectTransformStream<T = UrlEncodedEntry> = TransformStream<SAUEventInterface, T>;

/**
 * Constructor type of `EventToObjectTransformStream` with mode-specific output type inference.
 */
export interface EventToObjectTransformStreamConstructor {
  readonly skip: typeof skip
  readonly toTuple: EventToObjectEntryMapper<UrlEncodedEntry>
  new (): EventToObjectTransformStream<UrlEncodedEntry>
  new <T>(options: EventToObjectEntriesMappedOptions<T>): EventToObjectTransformStream<T>
  new (options: EventToObjectEntriesDefaultOptions): EventToObjectTransformStream<UrlEncodedEntry>
  new (options: EventToObjectUrlSearchParamsOptions): EventToObjectTransformStream<URLSearchParams>
  new (options: EventToObjectArrayDuplicatesOptions): EventToObjectTransformStream<Record<string, string[]>>
  new (options: EventToObjectSingleDuplicatesOptions): EventToObjectTransformStream<Record<string, string>>
  new (options: EventToObjectAutoDuplicatesOptions): EventToObjectTransformStream<UrlEncodedObject>
  new <T = UrlEncodedEntry>(options?: EventToObjectTransformStreamOptions<T>): EventToObjectTransformStream<T>
}

class EventToObjectTransformStreamImpl<T = UrlEncodedEntry> extends TransformStream<SAUEventInterface, T> {
  static readonly skip: typeof skip = skip;
  static readonly toTuple: EventToObjectEntryMapper<UrlEncodedEntry> = entryToTuple;

  constructor(options?: EventToObjectTransformStreamOptions<T>) {
    const mode: EventToObjectMode = options?.mode ?? "entries";
    const duplicates: DuplicateKeyStrategy
      = options?.mode === "object" ? (options.duplicates ?? "auto") : "auto";
    const mapEntry: EventToObjectEntryMapper<T>
      = (options && "mapEntry" in options && options.mapEntry ? options.mapEntry : entryToTuple) as EventToObjectEntryMapper<T>;

    let inDocument = false;
    let entryIndex = 0;
    let hasEntries = false;
    let obj: Record<string, string | string[]> = {};
    let params = new URLSearchParams();

    const reset = (): void => {
      entryIndex = 0;
      hasEntries = false;
      obj = {};
      params = new URLSearchParams();
    };

    const addToObject = (key: string, value: string): void => {
      const exists = hasOwn(obj, key);
      switch (duplicates) {
        case "last":
          setOwnProperty(obj, key, value);
          return;
        case "first":
          if (!exists) {
            setOwnProperty(obj, key, value);
          }
          return;
        case "array":
          if (exists) {
            (obj[key] as string[]).push(value);
          }
          else {
            setOwnProperty(obj, key, [value]);
          }
          return;
        case "auto":
          if (!exists) {
            setOwnProperty(obj, key, value);
          }
          else {
            const current = obj[key];
            if (Array.isArray(current)) {
              current.push(value);
            }
            else {
              setOwnProperty(obj, key, [current, value]);
            }
          }
      }
    };

    const emitAccumulated = (controller: TransformStreamDefaultController<T>): void => {
      if (mode === "urlSearchParams") {
        controller.enqueue(params as unknown as T);
      }
      else {
        controller.enqueue(obj as unknown as T);
      }
      reset();
    };

    super({
      transform(event, controller) {
        switch (event.name) {
          case "startDocument":
            if (inDocument) {
              throw new EventToObjectTransformStreamError("Unexpected startDocument while already in document");
            }
            reset();
            inDocument = true;
            return;
          case "endDocument":
            if (!inDocument) {
              throw new EventToObjectTransformStreamError("Unexpected endDocument outside document");
            }
            inDocument = false;
            if (mode !== "entries") {
              emitAccumulated(controller);
            }
            else {
              entryIndex = 0;
            }
            return;
          case "entry": {
            if (mode === "entries") {
              let mapped: T | typeof skip;
              try {
                mapped = mapEntry({
                  key: event.key,
                  value: event.value,
                  hasValue: event.hasValue ?? true,
                  entryIndex,
                  skip,
                });
              }
              catch (err: unknown) {
                throw new EventToObjectTransformStreamError(
                  err instanceof Error ? err.message : String(err),
                  { cause: err },
                );
              }
              entryIndex += 1;
              if (mapped !== skip) {
                controller.enqueue(mapped);
              }
              return;
            }
            hasEntries = true;
            if (mode === "urlSearchParams") {
              params.append(event.key, event.value);
            }
            else {
              addToObject(event.key, event.value);
            }
          }
        }
      },
      flush(controller) {
        if (inDocument) {
          throw new EventToObjectTransformStreamError("Unexpected end of stream before endDocument");
        }
        if (mode !== "entries" && hasEntries) {
          emitAccumulated(controller);
        }
      },
    });
  }
}

/**
 * A `TransformStream` that reconstructs `[key, value]` tuples (default, O(1) streaming),
 * native `URLSearchParams` (`mode: "urlSearchParams"`), or plain objects (`mode: "object"`)
 * from a stream of SAU (Simple API for URL-encoded) events with full TypeScript type inference.
 */
export const EventToObjectTransformStream: EventToObjectTransformStreamConstructor = EventToObjectTransformStreamImpl;
