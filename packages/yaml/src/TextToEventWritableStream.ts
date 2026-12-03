import type { SAYHandler } from "./interface/index.js";
import type { TextToEventParserAdditionalHandler, TextToEventParserOptions } from "./TextToEventParser.js";
import { TextToEventParser } from "./TextToEventParser.js";

/**
 * A `WritableStream` that accepts YAML text chunks and emits SAY events via handler callbacks.
 */
export class TextToEventWritableStream extends WritableStream<string> {
  #parser: TextToEventParser;

  /**
   * Creates a new `TextToEventWritableStream`.
   * @param handler Callback handlers invoked for emitted SAY events and errors.
   * @param options Parser configuration options.
   */
  constructor(
    handler: Partial<SAYHandler & TextToEventParserAdditionalHandler>,
    options: TextToEventParserOptions = {},
  ) {
    const parser = new TextToEventParser({ handler, ...options });
    super({
      write: (chunk: string) => {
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
