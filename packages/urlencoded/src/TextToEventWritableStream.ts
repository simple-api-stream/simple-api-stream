import {
  BinaryToEventParser,
  type BinaryToEventParserOptions,
} from "./BinaryToEventParser.js";
import type { SAUEventInterface } from "./event-interface/index.js";
import type { SAUHandler } from "./interface/index.js";
import { Utf8ChunkEncoder } from "./utf8ChunkEncoder.js";

/**
 * Configuration options for `TextToEventWritableStream`.
 */
export type TextToEventWritableStreamOptions = BinaryToEventParserOptions;

/**
 * `WritableStream` that parses incoming `application/x-www-form-urlencoded` string chunks
 * and invokes callbacks on a `SAUHandler`.
 */
export class TextToEventWritableStream extends WritableStream<string> {
  /**
   * Creates a new `TextToEventWritableStream`.
   *
   * @param handler Callback handler receiving parsed SAU events.
   * @param options Optional parser configuration.
   */
  constructor(handler: SAUHandler, options?: TextToEventWritableStreamOptions) {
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
    const encoder = new Utf8ChunkEncoder();
    super({
      write(chunk) {
        try {
          parser.write(encoder.encode(chunk));
        }
        catch (err: unknown) {
          handler.onError?.(err);
          throw err;
        }
      },
      close() {
        try {
          parser.write(encoder.flush());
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
