import type { SACBEventInterface } from "./event-interface/index.js";
import type { SACBHandler } from "./interface/index.js";
import {
  CBORBinaryToSACBParser,
  type CBORBinaryToSACBParserAdditionalHandler,
  type CBORBinaryToSACBParserOptions,
} from "./CBORBinaryToSACBParser.js";

/**
 * Configuration options for `CBORBinaryToSACBTransformStream`.
 */
export type CBORBinaryToSACBTransformStreamOptions = Omit<CBORBinaryToSACBParserOptions, "handler"> & {
  /** Optional debug lifecycle hooks (`onParseBefore`, `onParseAfter`, `onParseLoopBefore`, `onParseLoopAfter`). */
  handler?: Partial<CBORBinaryToSACBParserAdditionalHandler>
};

/**
 * A `TransformStream` that converts CBOR binary chunks (`Uint8Array`) into a stream of SACB events.
 */
export class CBORBinaryToSACBTransformStream extends TransformStream<Uint8Array, SACBEventInterface> {
  #parser: CBORBinaryToSACBParser;

  constructor(options: CBORBinaryToSACBTransformStreamOptions = {}) {
    let parser!: CBORBinaryToSACBParser;
    super({
      start: (controller) => {
        const handler = toHandler(controller, options.handler ?? {});
        parser = new CBORBinaryToSACBParser({ ...options, handler });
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
  additional: Partial<CBORBinaryToSACBParserAdditionalHandler>,
): Partial<SACBHandler & CBORBinaryToSACBParserAdditionalHandler> {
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
