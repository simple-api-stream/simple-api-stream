import type { SAMPHandler } from "./interface/index.js";
import {
  BinaryToEventParser,
  type BinaryToEventParserAdditionalHandler,
  type BinaryToEventParserOptions,
} from "./BinaryToEventParser.js";

/**
 * Configuration options for `BinaryToEventWritableStream`.
 */
export type BinaryToEventWritableStreamOptions = Omit<BinaryToEventParserOptions, "handler">;

/**
 * A `WritableStream` that parses MessagePack binary chunks (`Uint8Array`) and invokes callbacks on a `SAMPHandler`.
 */
export class BinaryToEventWritableStream extends WritableStream<Uint8Array> {
  #parser: BinaryToEventParser;

  constructor(
    handler: Partial<SAMPHandler & BinaryToEventParserAdditionalHandler>,
    options: BinaryToEventWritableStreamOptions = {},
  ) {
    let parser!: BinaryToEventParser;
    super({
      start: (controller) => {
        parser = new BinaryToEventParser({
          ...options,
          handler: {
            ...handler,
            onError: (err) => {
              handler.onError?.(err);
              controller.error(err);
            },
          },
        });
      },
      write: (chunk: Uint8Array) => {
        parser.enqueue(chunk);
      },
      close: () => {
        parser.flush();
      },
      abort: (reason: unknown) => {
        handler.onError?.(reason);
      },
    });
    this.#parser = parser;
  }

  /**
   * Returns the current parser status snapshot.
   */
  get status() {
    return this.#parser.status;
  }
}
