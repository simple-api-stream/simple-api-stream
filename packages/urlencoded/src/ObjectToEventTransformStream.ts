import {
  EndDocumentEvent,
  EntryEvent,
  StartDocumentEvent,
} from "./event/index.js";
import type { SAUEventInterface } from "./event-interface/index.js";

const skip = Symbol.for("ObjectToEventTransformStream.skip");

/**
 * Default input tuple accepted by `ObjectToEventTransformStream` (`mode: "entries"`).
 * Matches the chunks yielded by `ReadableStream.from(new URLSearchParams(...))`, `Map`, and `Object.entries(obj)`.
 */
export type UrlEncodedEntryInput = readonly [key: string, value: unknown];

/**
 * Input mode for `ObjectToEventTransformStream`:
 * - `"entries"` (default): each chunk is a `[key, value]` tuple (`UrlEncodedEntryInput`) or custom value mapped via `mapEntry`; the entire stream forms one document.
 * - `"urlSearchParams"`: each chunk is a `URLSearchParams` instance representing one document.
 * - `"object"`: each chunk is a plain `Record<string, unknown>` representing one document (array values emit repeated entries).
 */
export type ObjectToEventMode = "entries" | "urlSearchParams" | "object";

/**
 * Context passed to the `mapEntry` callback of `ObjectToEventTransformStream` (`mode: "entries"`).
 */
export type ObjectToEventEntryContext = {
  /** Zero-based index of the input chunk. */
  entryIndex: number
  /** Return this symbol from `mapEntry` to skip emitting the current entry. */
  skip: typeof skip
};

/**
 * Callback that maps an arbitrary input chunk into a `[key, value]` tuple (or `skip` to omit it).
 */
export type ObjectToEventEntryMapper<T> = (
  entry: T,
  context: ObjectToEventEntryContext,
) => UrlEncodedEntryInput | typeof skip;

/**
 * Callback invoked when `ObjectToEventTransformStream` encounters a value that cannot be serialized as a URL-encoded scalar.
 */
export type ObjectToEventUnsupportedHandler = (arg: { value: unknown, skip: typeof skip }) => unknown;

type ObjectToEventCommonOptions = {
  /** Wrap emitted entry events in `startDocument` / `endDocument` (default: `true`). */
  makeDocument?: boolean
  /**
   * How to handle values that cannot be serialized as URL-encoded scalars (`null`, `undefined`, non-finite numbers,
   * objects, functions, symbols, invalid `Date`).
   * - `"ignore"` (default): omit the entry
   * - `"error"`: error the stream
   * - function: return a replacement value or `skip` to omit
   */
  unSupported?: "ignore" | "error" | ObjectToEventUnsupportedHandler
};

/** Options for default `"entries"` mode without a custom mapper. */
export type ObjectToEventEntriesDefaultOptions = ObjectToEventCommonOptions & {
  mode?: "entries"
  mapEntry?: undefined
};

/** Options for `"entries"` mode with a custom `mapEntry` mapper. */
export type ObjectToEventEntriesMappedOptions<T> = ObjectToEventCommonOptions & {
  mode?: "entries"
  mapEntry: ObjectToEventEntryMapper<T>
};

/** Options for `"urlSearchParams"` mode (1 `URLSearchParams` chunk = 1 document). */
export type ObjectToEventUrlSearchParamsOptions = {
  mode: "urlSearchParams"
  /** Wrap each `URLSearchParams` chunk in `startDocument` / `endDocument` (default: `true`). */
  makeDocument?: boolean
};

/** Options for `"object"` mode (1 plain object chunk = 1 document). */
export type ObjectToEventObjectOptions = ObjectToEventCommonOptions & {
  mode: "object"
};

/**
 * Union of all valid configuration options for `ObjectToEventTransformStream`.
 */
export type ObjectToEventTransformStreamOptions<T = UrlEncodedEntryInput>
  = ObjectToEventEntriesDefaultOptions
    | ObjectToEventEntriesMappedOptions<T>
    | ObjectToEventUrlSearchParamsOptions
    | ObjectToEventObjectOptions;

/**
 * Error thrown by `ObjectToEventTransformStream` when an invalid chunk, mapper error, or unsupported value is encountered.
 */
export class ObjectToEventTransformStreamError extends Error {
  /**
   * Creates a new `ObjectToEventTransformStreamError`.
   *
   * @param message Human-readable error description.
   * @param options Standard `ErrorOptions` (such as `cause`).
   */
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "ObjectToEventTransformStreamError";
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object"
    && value !== null
    && !Array.isArray(value)
    && !(value instanceof Date)
    && !(value instanceof URLSearchParams)
  );
}

/**
 * Instance type of `ObjectToEventTransformStream`.
 */
export type ObjectToEventTransformStream<T = UrlEncodedEntryInput> = TransformStream<T, SAUEventInterface>;

/**
 * Constructor type of `ObjectToEventTransformStream` with mode-specific input type enforcement.
 */
export interface ObjectToEventTransformStreamConstructor {
  readonly skip: typeof skip
  new (): ObjectToEventTransformStream<UrlEncodedEntryInput>
  new <T>(options: ObjectToEventEntriesMappedOptions<T>): ObjectToEventTransformStream<T>
  new (options: ObjectToEventEntriesDefaultOptions): ObjectToEventTransformStream<UrlEncodedEntryInput>
  new (options: ObjectToEventUrlSearchParamsOptions): ObjectToEventTransformStream<URLSearchParams>
  new (options: ObjectToEventObjectOptions): ObjectToEventTransformStream<Record<string, unknown>>
  new <T = UrlEncodedEntryInput>(options?: ObjectToEventTransformStreamOptions<T>): ObjectToEventTransformStream<T>
}

class ObjectToEventTransformStreamImpl<T = UrlEncodedEntryInput> extends TransformStream<T, SAUEventInterface> {
  static readonly skip: typeof skip = skip;

  constructor(options?: ObjectToEventTransformStreamOptions<T>) {
    const mode: ObjectToEventMode = options?.mode ?? "entries";
    const makeDocument = options?.makeDocument ?? true;
    const mapEntry: ObjectToEventEntryMapper<T> | undefined
      = options && "mapEntry" in options ? options.mapEntry : undefined;
    const unSupported: "ignore" | "error" | ObjectToEventUnsupportedHandler
      = options && "unSupported" in options && options.unSupported !== undefined
        ? options.unSupported
        : "ignore";

    let documentStarted = false;
    let entryIndex = 0;

    const ensureDocumentStarted = (controller: TransformStreamDefaultController<SAUEventInterface>): void => {
      if (makeDocument && !documentStarted) {
        documentStarted = true;
        controller.enqueue(new StartDocumentEvent());
      }
    };

    const resolveScalar = (value: unknown, allowUnsupported: boolean): { skipped: true } | { skipped: false, value: string } => {
      if (typeof value === "string") {
        return { skipped: false, value };
      }
      if (typeof value === "boolean") {
        return { skipped: false, value: value ? "true" : "false" };
      }
      if (typeof value === "number" && Number.isFinite(value)) {
        return { skipped: false, value: String(value) };
      }
      if (typeof value === "bigint") {
        return { skipped: false, value: value.toString() };
      }
      if (value instanceof Date && !Number.isNaN(value.getTime())) {
        return { skipped: false, value: value.toISOString() };
      }
      if (!allowUnsupported) {
        throw new ObjectToEventTransformStreamError(`unSupported handler returned unsupported value: ${String(value)}`);
      }
      if (unSupported === "ignore") {
        return { skipped: true };
      }
      if (unSupported === "error") {
        throw new ObjectToEventTransformStreamError(`Unsupported URL-encoded value: ${String(value)}`);
      }
      let replaced: unknown;
      try {
        replaced = unSupported({ value, skip });
      }
      catch (err: unknown) {
        throw new ObjectToEventTransformStreamError(
          err instanceof Error ? err.message : String(err),
          { cause: err },
        );
      }
      if (replaced === skip) {
        return { skipped: true };
      }
      return resolveScalar(replaced, false);
    };

    const emitKeyValue = (
      key: string,
      rawValue: unknown,
      controller: TransformStreamDefaultController<SAUEventInterface>,
    ): void => {
      if (Array.isArray(rawValue)) {
        for (const item of rawValue) {
          const resolved = resolveScalar(item, true);
          if (!resolved.skipped) {
            controller.enqueue(new EntryEvent(key, resolved.value));
          }
        }
        return;
      }
      const resolved = resolveScalar(rawValue, true);
      if (!resolved.skipped) {
        controller.enqueue(new EntryEvent(key, resolved.value));
      }
    };

    super({
      transform(chunk, controller) {
        if (mode === "urlSearchParams") {
          if (!(chunk instanceof URLSearchParams)) {
            throw new ObjectToEventTransformStreamError("URL-encoded chunk must be a URLSearchParams instance in urlSearchParams mode");
          }
          if (makeDocument) controller.enqueue(new StartDocumentEvent());
          for (const [k, v] of chunk) {
            controller.enqueue(new EntryEvent(k, v));
          }
          if (makeDocument) controller.enqueue(new EndDocumentEvent());
          return;
        }

        if (mode === "object") {
          if (!isPlainObject(chunk)) {
            throw new ObjectToEventTransformStreamError("URL-encoded chunk must be a plain object in object mode");
          }
          if (makeDocument) controller.enqueue(new StartDocumentEvent());
          for (const [k, v] of Object.entries(chunk)) {
            emitKeyValue(k, v, controller);
          }
          if (makeDocument) controller.enqueue(new EndDocumentEvent());
          return;
        }

        // mode === "entries"
        let pair: UrlEncodedEntryInput | typeof skip;
        if (mapEntry) {
          try {
            pair = mapEntry(chunk, { entryIndex, skip });
          }
          catch (err: unknown) {
            throw new ObjectToEventTransformStreamError(
              err instanceof Error ? err.message : String(err),
              { cause: err },
            );
          }
        }
        else {
          if (!Array.isArray(chunk) || chunk.length < 2) {
            throw new ObjectToEventTransformStreamError("URL-encoded input chunk must be a [key, value] tuple in entries mode");
          }
          pair = chunk as unknown as UrlEncodedEntryInput;
        }
        entryIndex += 1;
        if (pair === skip) return;

        ensureDocumentStarted(controller);
        emitKeyValue(String(pair[0]), pair[1], controller);
      },
      flush(controller) {
        if (mode === "entries" && makeDocument) {
          ensureDocumentStarted(controller);
          controller.enqueue(new EndDocumentEvent());
        }
      },
    });
  }
}

/**
 * A `TransformStream` that converts `[key, value]` tuples (`mode: "entries"`, default),
 * `URLSearchParams` (`mode: "urlSearchParams"`), or plain objects (`mode: "object"`)
 * into SAU (Simple API for URL-encoded) events with full TypeScript input type enforcement.
 */
export const ObjectToEventTransformStream: ObjectToEventTransformStreamConstructor = ObjectToEventTransformStreamImpl;
