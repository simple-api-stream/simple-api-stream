import type { SAMPHandler } from "./interface/index.js";
import {
  MsgPackBinaryToSAMPParser,
  type MsgPackBinaryToSAMPParserAdditionalHandler,
  type MsgPackBinaryToSAMPParserOptions,
} from "./MsgPackBinaryToSAMPParser.js";

/**
 * Configuration options for `MsgPackBinaryToSAMPEventWritableStream`.
 */
export type MsgPackBinaryToSAMPEventWritableStreamOptions = Omit<MsgPackBinaryToSAMPParserOptions, "handler">;

/**
 * A `WritableStream` that parses MessagePack binary chunks (`Uint8Array`) and invokes callbacks on a `SAMPHandler`.
 */
export class MsgPackBinaryToSAMPEventWritableStream extends WritableStream<Uint8Array> {
  #parser: MsgPackBinaryToSAMPParser;

  constructor(
    handler: Partial<SAMPHandler & MsgPackBinaryToSAMPParserAdditionalHandler>,
    options: MsgPackBinaryToSAMPEventWritableStreamOptions = {},
  ) {
    let parser!: MsgPackBinaryToSAMPParser;
    super({
      start: (controller) => {
        parser = new MsgPackBinaryToSAMPParser({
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
