import type { SATEventInterface } from "./event-interface/index.js";
import type { SATHandler } from "./interface/index.js";
import type { TextToEventParserAdditionalHandler, TextToEventParserOptions } from "./TextToEventParser.js";
import { TextToEventParser } from "./TextToEventParser.js";

/**
 * A `TransformStream` that converts TOML text chunks into a stream of SAT events.
 */
export class TextToEventTransformStream extends TransformStream<string, SATEventInterface> {
  #parser: TextToEventParser;

  /**
   * Creates a new `TextToEventTransformStream`.
   * @param options Optional parser configuration and additional lifecycle hooks.
   */
  constructor(
    options: TextToEventParserOptions & { handler?: Partial<TextToEventParserAdditionalHandler> } = {},
  ) {
    let parser!: TextToEventParser;
    super({
      start: (controller) => {
        const handler = toHandler(controller, options.handler ?? {});
        parser = new TextToEventParser({ handler, ...options });
      },
      transform: (chunk: string) => {
        parser.enqueue(chunk);
      },
      flush: () => {
        parser.flush();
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

function toHandler(
  controller: TransformStreamDefaultController<SATEventInterface>,
  additional: Partial<TextToEventParserAdditionalHandler>,
): Partial<SATHandler & TextToEventParserAdditionalHandler> {
  const enqueue = (event: SATEventInterface) => controller.enqueue(event);
  return {
    ...additional,
    onStartDocument: enqueue,
    onEndDocument: enqueue,
    onComment: enqueue,
    onTable: enqueue,
    onArrayTable: enqueue,
    onKey: enqueue,
    onStartInlineTable: enqueue,
    onEndInlineTable: enqueue,
    onStartArray: enqueue,
    onEndArray: enqueue,
    onValue: enqueue,
    onError: (err: unknown) => controller.error(err),
  };
}
