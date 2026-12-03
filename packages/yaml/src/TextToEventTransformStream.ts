import type { SAYEventInterface } from "./event-interface/index.js";
import type { SAYHandler } from "./interface/index.js";
import type { TextToEventParserAdditionalHandler, TextToEventParserOptions } from "./TextToEventParser.js";
import { TextToEventParser } from "./TextToEventParser.js";

/**
 * A `TransformStream` that converts YAML text chunks into a stream of SAY events.
 */
export class TextToEventTransformStream extends TransformStream<string, SAYEventInterface> {
  #parser: TextToEventParser;

  /**
   * Creates a new `TextToEventTransformStream`.
   * @param options Parser configuration options and optional additional event handlers.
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
  controller: TransformStreamDefaultController<SAYEventInterface>,
  additional: Partial<TextToEventParserAdditionalHandler>,
): Partial<SAYHandler & TextToEventParserAdditionalHandler> {
  const enqueue = (event: SAYEventInterface) => controller.enqueue(event);
  return {
    ...additional,
    onStartDocument: enqueue,
    onEndDocument: enqueue,
    onComment: enqueue,
    onStartMap: enqueue,
    onEndMap: enqueue,
    onStartArray: enqueue,
    onEndArray: enqueue,
    onKey: enqueue,
    onScalar: enqueue,
    onAlias: enqueue,
    onError: (err: unknown) => controller.error(err),
  };
}
