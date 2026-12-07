import {
  BinaryToEventParser,
  type BinaryToEventParserOptions,
} from "./BinaryToEventParser.js";
import type { SAUEventInterface } from "./event-interface/index.js";

/**
 * Configuration options for `BinaryToEventTransformStream`.
 */
export type BinaryToEventTransformStreamOptions = BinaryToEventParserOptions;

/**
 * Streaming `application/x-www-form-urlencoded` parser `TransformStream`
 * converting `Uint8Array` chunks into SAU events.
 */
export class BinaryToEventTransformStream extends TransformStream<Uint8Array, SAUEventInterface> {
  /**
   * Creates a new `BinaryToEventTransformStream`.
   *
   * @param options Optional parser configuration.
   */
  constructor(options?: BinaryToEventTransformStreamOptions) {
    let parser!: BinaryToEventParser;
    super({
      start(controller) {
        parser = new BinaryToEventParser((event) => {
          controller.enqueue(event);
        }, options);
      },
      transform(chunk) {
        parser.write(chunk);
      },
      flush() {
        parser.end();
      },
    });
  }
}
