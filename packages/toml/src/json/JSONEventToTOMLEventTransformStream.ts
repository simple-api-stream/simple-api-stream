import { EventToObjectTransformStream as JSONEventToObjectTransformStream, type StreamEvent as SAJEventInterface } from "@simple-api-stream/json";
import type { SATEventInterface } from "../event-interface/index.js";
import { ObjectToEventTransformStream, type ObjectToEventTransformStreamOptions } from "../ObjectToEventTransformStream.js";

/**
 * Configuration options for `JSONEventToTOMLEventTransformStream`.
 */
export type JSONEventToTOMLEventTransformStreamOptions = ObjectToEventTransformStreamOptions & {
  /** Accept multiple top-level JSON documents in one stream (default: `false`). */
  multiple?: boolean
};

/**
 * A `TransformStream` that converts SAJ (Simple API for JSON) events into SAT (Simple API for TOML) events.
 */
export class JSONEventToTOMLEventTransformStream extends TransformStream<SAJEventInterface, SATEventInterface> {
  /**
   * Creates a new `JSONEventToTOMLEventTransformStream`.
   * @param options Optional configuration for JSON-to-TOML event conversion.
   */
  constructor(options?: JSONEventToTOMLEventTransformStreamOptions) {
    const { multiple = false, ...satOptions } = options ?? {};
    const sajToObj = new JSONEventToObjectTransformStream<unknown>({ multiple });
    const objToSat = new ObjectToEventTransformStream(satOptions);
    const piped = sajToObj.readable.pipeThrough(objToSat);
    const writer = sajToObj.writable.getWriter();
    const reader = piped.getReader();

    let controller_!: TransformStreamDefaultController<SATEventInterface>;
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
