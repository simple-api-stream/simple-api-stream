import {
  EventToObjectTransformStream as JSONEventToObjectTransformStream,
  type StreamEvent as SAJEventInterface,
} from "@simple-api-stream/json";
import type { SAUEventInterface } from "../event-interface/index.js";
import {
  ObjectToEventTransformStream,
  ObjectToEventTransformStreamError,
  type ObjectToEventUnsupportedHandler,
  type UrlEncodedEntryInput,
} from "../ObjectToEventTransformStream.js";
import type { UrlEncodedToJSONMode } from "./UrlEncodedEventToJSONEventTransformStream.js";

/**
 * Configuration options for `JSONEventToUrlEncodedEventTransformStream`.
 */
export type JSONEventToUrlEncodedEventTransformStreamOptions = {
  /**
   * Expected input JSON structure:
   * - `"object"` (default): converts top-level JSON objects (`{ k: v, tags: ["a", "b"] }`) into URL-encoded events.
   * - `"entries"`: converts top-level JSON arrays of `[key, value]` tuples (`[["a", "1"], ["a", "2"]]`) into URL-encoded events.
   */
  mode?: UrlEncodedToJSONMode
  /** Wrap each emitted URL-encoded document in `startDocument` / `endDocument` (default: `true`). */
  makeDocument?: boolean
  /** Accept multiple top-level JSON documents in one stream (default: `false`). */
  multiple?: boolean
  /** How to handle unsupported values (`null`, nested objects, etc.; default: `"ignore"`). */
  unSupported?: "ignore" | "error" | ObjectToEventUnsupportedHandler
};

function noop(): void {}

/**
 * A `TransformStream` that converts SAJ (Simple API for JSON) events into SAU (Simple API for URL-encoded) events.
 */
export class JSONEventToUrlEncodedEventTransformStream extends TransformStream<SAJEventInterface, SAUEventInterface> {
  /**
   * Creates a new `JSONEventToUrlEncodedEventTransformStream`.
   *
   * @param options Optional conversion mode, document framing, and unsupported value options.
   */
  constructor(options?: JSONEventToUrlEncodedEventTransformStreamOptions) {
    const mode = options?.mode ?? "object";
    const makeDocument = options?.makeDocument ?? true;
    const multiple = options?.multiple ?? false;
    const unSupported = options?.unSupported;

    let controller_!: TransformStreamDefaultController<SAUEventInterface>;

    if (mode === "entries") {
      const sajToObj = new JSONEventToObjectTransformStream<unknown>({ multiple });
      const writer = sajToObj.writable.getWriter();
      const reader = sajToObj.readable.getReader();

      const pump = (async () => {
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (!Array.isArray(value)) {
              throw new ObjectToEventTransformStreamError(
                "JSON root value must be an array of [key, value] tuples in entries mode",
              );
            }
            const entriesToSau = new ObjectToEventTransformStream({
              mode: "entries",
              makeDocument,
              unSupported,
            });
            const entryWriter = entriesToSau.writable.getWriter();
            const entryReader = entriesToSau.readable.getReader();
            const entryPump = (async () => {
              while (true) {
                const step = await entryReader.read();
                if (step.done) break;
                controller_.enqueue(step.value);
              }
            })();
            entryPump.catch(noop);
            for (const item of value) {
              await entryWriter.write(item as UrlEncodedEntryInput);
            }
            await entryWriter.close();
            await entryPump;
          }
        }
        catch (err: unknown) {
          await reader.cancel(err).catch(noop);
          throw err;
        }
      })();
      pump.catch(noop);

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
      return;
    }

    // mode === "object"
    const sajToObj = new JSONEventToObjectTransformStream<Record<string, unknown>>({ multiple });
    const objToSau = new ObjectToEventTransformStream({
      mode: "object",
      makeDocument,
      unSupported,
    });
    const piped = sajToObj.readable.pipeThrough(objToSau);
    const writer = sajToObj.writable.getWriter();
    const reader = piped.getReader();

    const pump = (async () => {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        controller_.enqueue(value);
      }
    })();
    pump.catch(noop);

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
