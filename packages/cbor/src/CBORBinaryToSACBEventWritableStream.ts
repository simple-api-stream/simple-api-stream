import type { SACBHandler } from "./interface/index.js";
import {
  CBORBinaryToSACBParser,
  type CBORBinaryToSACBParserAdditionalHandler,
  type CBORBinaryToSACBParserOptions,
} from "./CBORBinaryToSACBParser.js";

/**
 * Configuration options for `CBORBinaryToSACBEventWritableStream`.
 */
export type CBORBinaryToSACBEventWritableStreamOptions = Omit<CBORBinaryToSACBParserOptions, "handler">;

/**
 * A `WritableStream` that parses CBOR binary chunks (`Uint8Array`) and invokes callbacks on a `SACBHandler`.
 */
export class CBORBinaryToSACBEventWritableStream extends WritableStream<Uint8Array> {
  #parser: CBORBinaryToSACBParser;

  constructor(
    handler: Partial<SACBHandler & CBORBinaryToSACBParserAdditionalHandler>,
    options: CBORBinaryToSACBEventWritableStreamOptions = {},
  ) {
    let parser!: CBORBinaryToSACBParser;
    super({
      start: (controller) => {
        parser = new CBORBinaryToSACBParser({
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
