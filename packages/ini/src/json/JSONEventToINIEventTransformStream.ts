import { EventToObjectTransformStream as JSONEventToObjectTransformStream, type StreamEvent as SAJEventInterface } from "@simple-api-stream/json";
import type { SAIEventInterface } from "../event-interface/index.js";
import { ObjectToEventTransformStream, type ObjectToEventTransformStreamOptions } from "../ObjectToEventTransformStream.js";

/**
 * Configuration options for `JSONEventToINIEventTransformStream`.
 */
export type JSONEventToINIEventTransformStreamOptions = ObjectToEventTransformStreamOptions & {
  /** Accept multiple top-level JSON documents in one stream (default: `false`). */
  multiple?: boolean
};

/**
 * A `TransformStream` that converts SAJ (Simple API for JSON) events into SAI (Simple API for INI) events.
 */
export class JSONEventToINIEventTransformStream extends TransformStream<SAJEventInterface, SAIEventInterface> {
  /**
   * Creates a new `JSONEventToINIEventTransformStream`.
   * @param options Optional configuration for JSON-to-INI event conversion.
   */
  constructor(options?: JSONEventToINIEventTransformStreamOptions) {
    const { multiple = false, ...saiOptions } = options ?? {};
    const sajToObj = new JSONEventToObjectTransformStream<unknown>({ multiple });
    const objToSai = new ObjectToEventTransformStream(saiOptions);
    const piped = sajToObj.readable.pipeThrough(objToSai);
    const writer = sajToObj.writable.getWriter();
    const reader = piped.getReader();

    let controller_!: TransformStreamDefaultController<SAIEventInterface>;
    const pump = (async () => {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        controller_.enqueue(value);
      }
    })();
    pump.catch(() => {});

    super({
      start: (controller) => {
        controller_ = controller;
      },
      transform: async (chunk) => {
        await writer.write(chunk);
      },
      flush: async () => {
        await writer.close();
        await pump;
      },
    });
  }
}
