import type { SAJHandler } from "./interface/index.js";
import type { TextToEventParserAdditionalHandler, TextToEventParserMultipleOptions } from "./TextToEventParser.js";
import { TextToEventParser } from "./TextToEventParser.js";

/**
 * WritableStream that parses incoming JSON text chunks and invokes SAJ handler callbacks.
 */
export class TextToEventWritableStream extends WritableStream<string> {
  #parser: TextToEventParser;
  /**
   * Creates a new `TextToEventWritableStream`.
   * @param handler SAJ event and optional parser lifecycle handler callbacks.
   * @param options Optional parser configuration flags.
   */
  constructor(handler: Partial<SAJHandler & TextToEventParserAdditionalHandler>, options?: { skipDocument?: boolean, allowComments?: boolean, allowTrailingCommas?: boolean } & TextToEventParserMultipleOptions) {
    const buffer = new TextToEventParser({ handler, ...(options ?? {}) });
    super({

      /**
       * Called for each written XML text chunk.
       * Delegates to the parser to enqueue and process the data.
       */
      write: (chunk: string) => {
        buffer.enqueue(chunk);
      },

      /**
       * Called when the stream is closed.
       * Flushes any remaining buffered XML data.
       */
      close: () => {
        buffer.flush();
      },

      /**
       * Called if the stream is aborted.
       * If an `onError` handler is provided, it is invoked with the abort reason.
       */
      abort: (reason: unknown) => {
        handler.onError?.(reason);
      },
    });
    this.#parser = buffer;
  }

  /**
   * Returns the current parser status snapshot.
   */
  get status() {
    return this.#parser.status;
  }
}
