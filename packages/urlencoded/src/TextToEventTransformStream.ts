import {
  BinaryToEventParser,
  type BinaryToEventParserOptions,
} from "./BinaryToEventParser.js";
import type { SAUEventInterface } from "./event-interface/index.js";
import { Utf8ChunkEncoder } from "./utf8ChunkEncoder.js";

/**
 * Configuration options for `TextToEventTransformStream`.
 */
export type TextToEventTransformStreamOptions = BinaryToEventParserOptions;

/**
 * Streaming `application/x-www-form-urlencoded` parser `TransformStream`
 * converting `string` chunks into SAU events (UTF-8 encoded into `BinaryToEventParser`).
 */
export class TextToEventTransformStream extends TransformStream<string, SAUEventInterface> {
  /**
   * Creates a new `TextToEventTransformStream`.
   *
   * @param options Optional parser configuration.
   */
  constructor(options?: TextToEventTransformStreamOptions) {
    let parser!: BinaryToEventParser;
    const encoder = new Utf8ChunkEncoder();
    super({
      start(controller) {
        parser = new BinaryToEventParser((event) => {
          controller.enqueue(event);
        }, options);
      },
      transform(chunk) {
        parser.write(encoder.encode(chunk));
      },
      flush() {
        parser.write(encoder.flush());
        parser.end();
      },
    });
  }
}
