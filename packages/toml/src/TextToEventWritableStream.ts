import type { SATHandler } from "./interface/index.js";
import type { TextToEventParserAdditionalHandler, TextToEventParserOptions } from "./TextToEventParser.js";
import { TextToEventParser } from "./TextToEventParser.js";

/**
 * A `WritableStream` that accepts TOML text chunks and emits SAT events via handler callbacks.
 */
export class TextToEventWritableStream extends WritableStream<string> {
  #parser: TextToEventParser;

  /**
   * Creates a new `TextToEventWritableStream`.
   * @param handler Callback handler receiving parsed SAT events and optional parser hooks.
   * @param options Optional TOML parser settings.
   */
  constructor(
    handler: Partial<SATHandler & TextToEventParserAdditionalHandler>,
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
