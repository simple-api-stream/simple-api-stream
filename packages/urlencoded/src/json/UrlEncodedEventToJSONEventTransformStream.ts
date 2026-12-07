import type { StreamEvent as SAJEventInterface } from "@simple-api-stream/json";
import type { SAUEventInterface } from "../event-interface/index.js";
import {
  EventToObjectTransformStream,
  type DuplicateKeyStrategy,
} from "../EventToObjectTransformStream.js";

/**
 * Conversion mode for `UrlEncodedEventToJSONEventTransformStream`:
 * - `"object"` (default): converts each URL-encoded document into a JSON object (`{ key: value }` / `{ key: [v1, v2] }`).
 * - `"entries"`: streams each URL-encoded document in O(1) memory as a JSON array of `[key, value]` tuples (`[["a", "1"], ...]`).
 */
export type UrlEncodedToJSONMode = "object" | "entries";

/**
 * Configuration options for `UrlEncodedEventToJSONEventTransformStream`.
 */
export type UrlEncodedEventToJSONEventTransformStreamOptions = {
  /** Output JSON structure (`"object"` default, or `"entries"` for O(1) streaming tuples). */
  mode?: UrlEncodedToJSONMode
  /** Duplicate key strategy when `mode` is `"object"` (default: `"auto"`). */
  duplicates?: DuplicateKeyStrategy
  /** Wrap each emitted JSON document in `startDocument` / `endDocument` (default: `true`). */
  makeDocument?: boolean
};

function* emitObjectAsSAJ(obj: Record<string, string | string[]>): Generator<SAJEventInterface> {
  yield { name: "startMap" };
  for (const [key, val] of Object.entries(obj)) {
    yield { name: "key", key };
    if (Array.isArray(val)) {
      yield { name: "startArray" };
      for (const item of val) {
        yield { name: "value", type: "string", value: item };
      }
      yield { name: "endArray" };
    }
    else {
      yield { name: "value", type: "string", value: val };
    }
  }
  yield { name: "endMap" };
}

/**
 * A `TransformStream` that converts SAU (Simple API for URL-encoded) events into SAJ (Simple API for JSON) events.
 */
export class UrlEncodedEventToJSONEventTransformStream extends TransformStream<SAUEventInterface, SAJEventInterface> {
  /**
   * Creates a new `UrlEncodedEventToJSONEventTransformStream`.
   *
   * @param options Optional conversion mode, duplicate key strategy, and document framing options.
   */
  constructor(options?: UrlEncodedEventToJSONEventTransformStreamOptions) {
    const mode = options?.mode ?? "object";
    const duplicates = options?.duplicates ?? "auto";
    const makeDocument = options?.makeDocument ?? true;

    if (mode === "entries") {
      let inDocument = false;
      let arrayStarted = false;

      const openArray = (controller: TransformStreamDefaultController<SAJEventInterface>): void => {
        if (arrayStarted) return;
        arrayStarted = true;
        if (makeDocument) controller.enqueue({ name: "startDocument", kind: "json" });
        controller.enqueue({ name: "startArray" });
      };

      const closeArray = (controller: TransformStreamDefaultController<SAJEventInterface>): void => {
        arrayStarted = false;
        controller.enqueue({ name: "endArray" });
        if (makeDocument) controller.enqueue({ name: "endDocument" });
      };

      super({
        transform(event, controller) {
          switch (event.name) {
            case "startDocument":
              inDocument = true;
              openArray(controller);
              return;
            case "endDocument":
              inDocument = false;
              if (arrayStarted) {
                closeArray(controller);
              }
              return;
            case "entry":
              openArray(controller);
              controller.enqueue({ name: "startArray" });
              controller.enqueue({ name: "value", type: "string", value: event.key });
              controller.enqueue({ name: "value", type: "string", value: event.value });
              controller.enqueue({ name: "endArray" });
          }
        },
        flush(controller) {
          if (!inDocument && arrayStarted) {
            closeArray(controller);
          }
        },
      });
      return;
    }

    // mode === "object"
    const reconstructor = new EventToObjectTransformStream<Record<string, string | string[]>>({
      mode: "object",
      duplicates,
    });
    const writer = reconstructor.writable.getWriter();
    const reader = reconstructor.readable.getReader();

    let controller_!: TransformStreamDefaultController<SAJEventInterface>;
    const pump = (async () => {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (makeDocument) {
          controller_.enqueue({ name: "startDocument", kind: "json" });
        }
        for (const sajEvent of emitObjectAsSAJ(value)) {
          controller_.enqueue(sajEvent);
        }
        if (makeDocument) {
          controller_.enqueue({ name: "endDocument" });
        }
      }
    })();
    pump.catch(() => {});

    super({
      start(controller) {
        controller_ = controller;
      },
      async transform(chunk) {
        await writer.write(chunk);
      },
      async flush() {
        await writer.close();
        await pump;
      },
    });
  }
}
