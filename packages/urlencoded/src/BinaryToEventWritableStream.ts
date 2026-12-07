import {
  BinaryToEventParser,
  type BinaryToEventParserOptions,
} from "./BinaryToEventParser.js";
import type { SAUEventInterface } from "./event-interface/index.js";
import type { SAUHandler } from "./interface/index.js";

/**
 * Configuration options for `BinaryToEventWritableStream`.
 */
export type BinaryToEventWritableStreamOptions = BinaryToEventParserOptions;

/**
 * `WritableStream` that parses incoming `application/x-www-form-urlencoded` byte chunks
 * and invokes callbacks on a `SAUHandler`.
 */
export class BinaryToEventWritableStream extends WritableStream<Uint8Array> {
  /**
   * Creates a new `BinaryToEventWritableStream`.
   *
   * @param handler Callback handler receiving parsed SAU events.
   * @param options Optional parser configuration.
   */
  constructor(handler: SAUHandler, options?: BinaryToEventWritableStreamOptions) {
    const dispatch = (event: SAUEventInterface): void => {
      switch (event.name) {
        case "startDocument":
          handler.onStartDocument?.(event);
          break;
        case "endDocument":
          handler.onEndDocument?.(event);
          break;
        case "entry":
          handler.onEntry?.(event);
          break;
      }
    };

    const parser = new BinaryToEventParser(dispatch, options);
    super({
      write(chunk) {
        try {
          parser.write(chunk);
        }
        catch (err: unknown) {
          handler.onError?.(err);
          throw err;
        }
      },
      close() {
        try {
          parser.end();
        }
        catch (err: unknown) {
          handler.onError?.(err);
          throw err;
        }
      },
      abort(reason) {
        handler.onError?.(reason);
      },
    });
  }
}
