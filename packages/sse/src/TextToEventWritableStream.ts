import {
  TextToEventTransformStream,
  type TextToEventTransformStreamOptions,
} from "./TextToEventTransformStream.js";
import type { SSEHandler } from "./interface/index.js";

/**
 * Configuration options for `TextToEventWritableStream`.
 */
export type TextToEventWritableStreamOptions = TextToEventTransformStreamOptions;

/**
 * `WritableStream` that parses incoming SSE text chunks and invokes callbacks on an `SSEHandler`.
 */
export class TextToEventWritableStream extends WritableStream<string> {
  /**
   * Creates a new `TextToEventWritableStream`.
   * @param handler Callback handlers invoked for emitted SSE events.
   * @param options Configuration options for SSE parsing behavior.
   */
  constructor(handler: SSEHandler, options?: TextToEventWritableStreamOptions) {
    const parserStream = new TextToEventTransformStream(options);
    const writer = parserStream.writable.getWriter();

    const consumePromise = (async () => {
      for await (const event of parserStream.readable) {
        switch (event.name) {
          case "startDocument":
            await handler.onStartDocument?.(event);
            break;
          case "endDocument":
            await handler.onEndDocument?.(event);
            break;
          case "message":
            await handler.onMessage?.(event);
            break;
          case "comment":
            await handler.onComment?.(event);
            break;
        }
      }
    })();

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
