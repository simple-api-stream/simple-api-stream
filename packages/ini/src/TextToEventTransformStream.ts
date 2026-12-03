import type { SAIEventInterface } from "./event-interface/index.js";
import type { SAIHandler } from "./interface/index.js";
import type { TextToEventParserAdditionalHandler, TextToEventParserOptions } from "./TextToEventParser.js";
import { TextToEventParser } from "./TextToEventParser.js";

/**
 * A `TransformStream` that converts INI text chunks into a stream of SAI events.
 */
export class TextToEventTransformStream extends TransformStream<string, SAIEventInterface> {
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
  controller: TransformStreamDefaultController<SAIEventInterface>,
  additional: Partial<TextToEventParserAdditionalHandler>,
): Partial<SAIHandler & TextToEventParserAdditionalHandler> {
  const enqueue = (event: SAIEventInterface) => controller.enqueue(event);
  return {
    ...additional,
    onStartDocument: enqueue,
    onEndDocument: enqueue,
    onComment: enqueue,
    onSection: enqueue,
    onEntry: enqueue,
    onError: (err: unknown) => controller.error(err),
  };
}
