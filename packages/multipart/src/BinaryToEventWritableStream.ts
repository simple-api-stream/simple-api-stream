import {
  BinaryToEventTransformStream,
  type BinaryToEventTransformStreamOptions,
} from "./BinaryToEventTransformStream.js";
import type { MultipartHandler } from "./interface/index.js";

/**
 * Configuration options for `BinaryToEventWritableStream`.
 */
export type BinaryToEventWritableStreamOptions = BinaryToEventTransformStreamOptions;

/**
 * `WritableStream` that parses incoming multipart binary chunks and invokes callbacks
 * on a `MultipartHandler` (with automatic `await using` disposal of each `PartBodyEvent`).
 */
export class BinaryToEventWritableStream extends WritableStream<Uint8Array> {
  /**
   * Creates a new `BinaryToEventWritableStream`.
   * @param handler Callback handlers invoked for emitted multipart events.
   * @param options Configuration options including the multipart boundary.
   */
  constructor(handler: MultipartHandler, options: BinaryToEventWritableStreamOptions) {
    const parserStream = new BinaryToEventTransformStream(options);
    const writer = parserStream.writable.getWriter();

    const consumePromise = (async () => {
      for await (await using event of parserStream.readable) {
        switch (event.name) {
          case "startDocument":
            await handler.onStartDocument?.(event);
            break;
          case "endDocument":
            await handler.onEndDocument?.(event);
            break;
          case "startPart":
            await handler.onStartPart?.(event);
            break;
          case "partHeader":
            await handler.onPartHeader?.(event);
            break;
          case "partBody":
            await handler.onPartBody?.(event);
            break;
          case "endPart":
            await handler.onEndPart?.(event);
            break;
        }
      }
    })();

    // Prevent unhandled rejection if consumer fails before close() is called
    consumePromise.catch(() => {});

    super({
      async write(chunk) {
        await writer.write(chunk);
      },
      async close() {
        await writer.close();
        await consumePromise;
      },
      async abort(reason) {
        await writer.abort(reason);
        await consumePromise.catch(() => {});
      },
    });
  }
}
