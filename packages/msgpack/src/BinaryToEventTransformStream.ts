import type { SAMPEventInterface } from "./event-interface/index.js";
import type { SAMPHandler } from "./interface/index.js";
import {
  BinaryToEventParser,
  type BinaryToEventParserAdditionalHandler,
  type BinaryToEventParserOptions,
} from "./BinaryToEventParser.js";

/**
 * Configuration options for `BinaryToEventTransformStream`.
 */
export type BinaryToEventTransformStreamOptions = Omit<BinaryToEventParserOptions, "handler"> & {
  /** Optional debug lifecycle hooks (`onParseBefore`, `onParseAfter`, `onParseLoopBefore`, `onParseLoopAfter`). */
  handler?: Partial<BinaryToEventParserAdditionalHandler>
};

/**
 * A `TransformStream` that converts MessagePack binary chunks (`Uint8Array`) into a stream of SAMP events.
 */
export class BinaryToEventTransformStream extends TransformStream<Uint8Array, SAMPEventInterface> {
  #parser: BinaryToEventParser;

  /**
   * @param options Configuration options for the transform stream.
   */
  constructor(options: BinaryToEventTransformStreamOptions = {}) {
    let parser!: BinaryToEventParser;
    super({
      start: (controller) => {
        const handler = toHandler(controller, options.handler ?? {});
        parser = new BinaryToEventParser({ ...options, handler });
      },
      transform: (chunk: Uint8Array) => {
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
  controller: TransformStreamDefaultController<SAMPEventInterface>,
  additional: Partial<BinaryToEventParserAdditionalHandler>,
): Partial<SAMPHandler & BinaryToEventParserAdditionalHandler> {
  const enqueue = (event: SAMPEventInterface) => controller.enqueue(event);
  return {
    ...additional,
    onStartDocument: enqueue,
    onEndDocument: enqueue,
    onStartArray: enqueue,
    onEndArray: enqueue,
    onStartMap: enqueue,
    onEndMap: enqueue,
    onValue: enqueue,
    onErrorEvent: enqueue,
    onError: (err: unknown) => controller.error(err),
  };
}
