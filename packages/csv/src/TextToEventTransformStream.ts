import type { SACEventInterface } from "./event-interface/index.js";
import type { SACHandler } from "./interface/index.js";
import type { TextToEventParserAdditionalHandler, TextToEventParserOptions } from "./TextToEventParser.js";
import { TextToEventParser } from "./TextToEventParser.js";

/**
 * A `TransformStream` that parses incoming CSV text chunks into SAC event objects.
 */
export class TextToEventTransformStream extends TransformStream<string, SACEventInterface> {
  #parser: TextToEventParser;

  /**
   * Creates a new `TextToEventTransformStream`.
   * @param options Optional parser configuration and lifecycle hooks.
   */
  constructor(options: TextToEventParserOptions & Partial<TextToEventParserAdditionalHandler> = {}) {
    const {
      onParseBefore,
      onParseLoopBefore,
      onParseLoopAfter,
      onParseAfter,
      ...parserOptions
    } = options;
    let parser!: TextToEventParser;
    super({
      start(controller) {
        const handler = toHandler(controller, {
          onParseBefore,
          onParseLoopBefore,
          onParseLoopAfter,
          onParseAfter,
        });
        parser = new TextToEventParser({ handler, ...parserOptions });
      },
      transform(chunk) {
        parser.enqueue(chunk);
      },
      flush() {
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
  controller: TransformStreamDefaultController<SACEventInterface>,
  additional: Partial<TextToEventParserAdditionalHandler>,
): Partial<SACHandler & TextToEventParserAdditionalHandler> {
  const enqueue = (event: SACEventInterface) => controller.enqueue(event);
  return {
    ...additional,
    onStartDocument: enqueue,
    onEndDocument: enqueue,
    onStartHeaderRow: enqueue,
    onEndHeaderRow: enqueue,
    onStartRecordRow: enqueue,
    onEndRecordRow: enqueue,
    onColumn: enqueue,
    onError: (err: unknown) => {
      controller.error(err);
      throw err;
    },
  };
}
