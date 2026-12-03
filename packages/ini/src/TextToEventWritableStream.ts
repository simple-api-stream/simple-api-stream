import type { SAIHandler } from "./interface/index.js";
import type { TextToEventParserAdditionalHandler, TextToEventParserOptions } from "./TextToEventParser.js";
import { TextToEventParser } from "./TextToEventParser.js";

/**
 * A `WritableStream` that accepts INI text chunks and emits SAI events via handler callbacks.
 */
export class TextToEventWritableStream extends WritableStream<string> {
  #parser: TextToEventParser;

  /**
   * Creates a new `TextToEventWritableStream`.
   * @param handler Callback handler receiving parsed SAI events and optional parser hooks.
   * @param options Optional INI parser settings.
   */
  constructor(
    handler: Partial<SAIHandler & TextToEventParserAdditionalHandler>,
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
