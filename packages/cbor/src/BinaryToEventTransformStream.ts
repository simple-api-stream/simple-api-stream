import type { SACBEventInterface } from "./event-interface/index.js";
import type { SACBHandler } from "./interface/index.js";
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
 * A `TransformStream` that converts CBOR binary chunks (`Uint8Array`) into a stream of SACB events.
 */
export class BinaryToEventTransformStream extends TransformStream<Uint8Array, SACBEventInterface> {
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
  controller: TransformStreamDefaultController<SACBEventInterface>,
  additional: Partial<BinaryToEventParserAdditionalHandler>,
): Partial<SACBHandler & BinaryToEventParserAdditionalHandler> {
  const enqueue = (event: SACBEventInterface) => controller.enqueue(event);
  return {
    ...additional,
    onStartDocument: enqueue,
    onEndDocument: enqueue,
    onStartArray: enqueue,
    onEndArray: enqueue,
    onStartMap: enqueue,
    onEndMap: enqueue,
    onTag: enqueue,
    onValue: enqueue,
    onErrorEvent: enqueue,
    onError: (err: unknown) => controller.error(err),
  };
}
