import type { SAJEventInterface } from "./event-interface/index.js";
import type { TextToEventParserMultipleOptions } from "./TextToEventParser.js";
import { TextToEventParser } from "./TextToEventParser.js";

type SAJHandler = Required<ConstructorParameters<typeof TextToEventParser>[0]["handler"]>;

/**
 * TransformStream that parses incoming JSON text chunks into SAJ event objects.
 */
export class TextToEventTransformStream extends TransformStream<string, SAJEventInterface> {
  #parser: TextToEventParser;
  /**
   * Creates a new `TextToEventTransformStream`.
   * @param options Optional parser flags and lifecycle hook callbacks.
   */
  constructor({ skipDocument, multiple, errorToEvent, allowComments, allowTrailingCommas, ...handler_ }: { skipDocument?: boolean, allowComments?: boolean, allowTrailingCommas?: boolean } & TextToEventParserMultipleOptions & Partial<Pick<SAJHandler, "onParseBefore" | "onParseAfter" | "onParseLoopAfter" | "onParseLoopBefore">> = {}) {
    let buffer!: TextToEventParser;
    super({

      /**
       * Initializes the SAJ parser with a handler that pushes parsed events
       * into the stream's output via `controller.enqueue()`.
       */
      start(controller) {
        const handler = toHandler(controller, handler_);
        buffer = new TextToEventParser({ handler, skipDocument, multiple, errorToEvent, allowComments, allowTrailingCommas } as ConstructorParameters<typeof TextToEventParser>[0]);
      },

      /**
       * Receives a chunk of JSON text and forwards it to the SAJ parser.
       */
      transform(chunk) {
        buffer.enqueue(chunk);
      },

      /**
       * Called when the writable side of the stream is closed.
       * Flushes any remaining buffered JSON data through the parser.
       */
      flush() {
        buffer.flush();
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

/**
 * controller -> handler
 * @param controller
 * @returns
 */
function toHandler(controller: TransformStreamDefaultController<SAJEventInterface>, handler: Partial<Pick<SAJHandler, "onParseBefore" | "onParseAfter" | "onParseLoopAfter" | "onParseLoopBefore">>): Partial<SAJHandler> {
  const enqueue = controller.enqueue.bind<typeof controller.enqueue>(controller);
  const error = (err: unknown) => {
    controller.error(err);
    throw err;
  };
  const iterable = [
    makeEntry("onStartMap", enqueue),
    makeEntry("onEndMap", enqueue),
    makeEntry("onStartArray", enqueue),
    makeEntry("onEndArray", enqueue),
    makeEntry("onKey", enqueue),
    makeEntry("onValue", enqueue),
    makeEntry("onComment", enqueue),
    makeEntry("onStartDocument", enqueue),
    makeEntry("onEndDocument", enqueue),
    makeEntry("onErrorEvent", enqueue),
    makeEntry("onError", error),
    ...(handler.onParseAfter ? [makeEntry("onParseAfter", arg => handler.onParseAfter!(arg))] : []),
    ...(handler.onParseBefore ? [makeEntry("onParseBefore", arg => handler.onParseBefore!(arg))] : []),
    ...(handler.onParseLoopAfter ? [makeEntry("onParseLoopAfter", arg => handler.onParseLoopAfter!(arg))] : []),
    ...(handler.onParseLoopBefore ? [makeEntry("onParseLoopBefore", arg => handler.onParseLoopBefore!(arg))] : []),
  ] as const;
  return Object.fromEntries(iterable) as Partial<SAJHandler>;
  function makeEntry<T extends keyof SAJHandler>(key: T, func: SAJHandler[T]) {
    return [key, func] as const;
  };
}
