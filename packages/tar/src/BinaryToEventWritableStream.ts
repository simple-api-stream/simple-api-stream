import {
  BinaryToEventTransformStream,
  type BinaryToEventTransformStreamOptions,
} from "./BinaryToEventTransformStream.js";
import type { TarHandler } from "./interface/index.js";

/**
 * Configuration options for `BinaryToEventWritableStream`.
 */
export type BinaryToEventWritableStreamOptions = BinaryToEventTransformStreamOptions;

function noop(): void {}

/**
 * `WritableStream` that parses incoming TAR byte chunks, invokes callbacks on a `TarHandler`,
 * and automatically drains unread entry bodies after each `onEntry` callback resolves.
 */
export class BinaryToEventWritableStream extends WritableStream<Uint8Array> {
  /**
   * Creates a new `BinaryToEventWritableStream`.
   *
   * @param handler Callback handler receiving parsed TAR events.
   * @param options Optional parser configuration.
   */
  constructor(handler: TarHandler, options?: BinaryToEventWritableStreamOptions) {
    const transform = new BinaryToEventTransformStream(options);
    const writer = transform.writable.getWriter();
    const reader = transform.readable.getReader();

    const pump = (async () => {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          await using event = value;
          switch (event.name) {
            case "startDocument":
              await handler.onStartDocument?.(event);
              break;
            case "entry":
              await handler.onEntry?.(event);
              break;
            case "endDocument":
              await handler.onEndDocument?.(event);
              break;
          }
        }
      }
      catch (err: unknown) {
        handler.onError?.(err);
        await reader.cancel(err).catch(noop);
        throw err;
      }
    })();
    pump.catch(noop);

    super({
      async write(chunk) {
        await writer.write(chunk);
      },
      async close() {
        await writer.close();
        await pump;
      },
      async abort(reason) {
        await writer.abort(reason).catch(noop);
        await pump.catch(noop);
      },
    });
  }
}
