import type { TextToEventParserAdditionalHandler, TextToEventParserOptions } from "./TextToEventParser.js";
import { TextToEventParser } from "./TextToEventParser.js";
import type { SACHandler } from "./interface/index.js";

/**
 * A `WritableStream` that accepts CSV text chunks and emits SAC events via handler callbacks.
 */
export class TextToEventWritableStream extends WritableStream<string> {
  #parser: TextToEventParser;

  /**
   * Creates a new `TextToEventWritableStream`.
   * @param handler Callback handler receiving parsed SAC events and optional parser hooks.
   * @param options Optional CSV parser settings.
   */
  constructor(
    handler: Partial<SACHandler & TextToEventParserAdditionalHandler>,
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
