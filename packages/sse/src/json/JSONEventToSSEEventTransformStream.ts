import {
  EventToObjectTransformStream as JSONEventToObjectTransformStream,
  EventToTextTransformStream as JSONEventToTextTransformStream,
  type StreamEvent as SAJEventInterface,
} from "@simple-api-stream/json";
import { EndDocumentEvent, SSEMessageEvent, StartDocumentEvent } from "../event/index.js";
import type { SSEEventInterface } from "../event-interface/index.js";
import { ObjectToEventTransformStream } from "../ObjectToEventTransformStream.js";
import type { SSEToJSONMode } from "./SSEEventToJSONEventTransformStream.js";

/**
 * Configuration options for `JSONEventToSSEEventTransformStream`.
 */
export type JSONEventToSSEEventTransformStreamOptions = {
  /**
   * Conversion mode:
   * - `"payload"` (default): serializes each JSON document as the `data` field of an SSE `message` event.
   * - `"message"`: expects each JSON document to be an `SSEMessage` object (`{ data, event?, id?, retry? }`).
   */
  mode?: SSEToJSONMode
  /** Wrap emitted SSE events in `startDocument` / `endDocument` (default: `true`). */
  makeDocument?: boolean
  /** Default `event:` field name attached to each emitted `SSEMessageEvent` in `"payload"` mode. */
  event?: string
  /** Accept multiple JSON documents in one stream in `"message"` mode (default: `true`). */
  multiple?: boolean
};

/**
 * A `TransformStream` that converts SAJ (Simple API for JSON) events into SSE events.
 */
export class JSONEventToSSEEventTransformStream extends TransformStream<SAJEventInterface, SSEEventInterface> {
  /**
   * Creates a new `JSONEventToSSEEventTransformStream`.
   *
   * @param options Optional conversion mode, document framing, and default event name options.
   */
  constructor(options?: JSONEventToSSEEventTransformStreamOptions) {
    const mode = options?.mode ?? "payload";
    const makeDocument = options?.makeDocument ?? true;
    const defaultEvent = options?.event;
    const multiple = options?.multiple ?? true;

    let controller_!: TransformStreamDefaultController<SSEEventInterface>;
    let documentStarted = false;

    const ensureDocumentStarted = (): void => {
      if (makeDocument && !documentStarted) {
        documentStarted = true;
        controller_.enqueue(new StartDocumentEvent());
      }
    };

    if (mode === "message") {
      const sajToObj = new JSONEventToObjectTransformStream<unknown>({ multiple });
      const objToSse = new ObjectToEventTransformStream<unknown>({ makeDocument: false });
      const piped = sajToObj.readable.pipeThrough(objToSse);
      const writer = sajToObj.writable.getWriter();
      const reader = piped.getReader();

      const pump = (async () => {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          ensureDocumentStarted();
          controller_.enqueue(value);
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
          if (makeDocument) {
            ensureDocumentStarted();
            controller_.enqueue(new EndDocumentEvent());
          }
        },
      });
      return;
    }

    // mode === "payload"
    const sajToText = new JSONEventToTextTransformStream({ summarize: "document" });
    const writer = sajToText.writable.getWriter();
    const reader = sajToText.readable.getReader();

    const pump = (async () => {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        ensureDocumentStarted();
        controller_.enqueue(
          new SSEMessageEvent(
            defaultEvent !== undefined ? { data: value, event: defaultEvent } : { data: value },
          ),
        );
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
        if (makeDocument) {
          ensureDocumentStarted();
          controller_.enqueue(new EndDocumentEvent());
        }
      },
    });
  }
}
