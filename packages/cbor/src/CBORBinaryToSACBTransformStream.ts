import type { SACBEventInterface } from "./event-interface/index.js";
import type { SACBHandler } from "./interface/index.js";
import {
  CBORBinaryToSACBParser,
  type CBORBinaryToSACBParserOptions,
} from "./CBORBinaryToSACBParser.js";

/**
 * Configuration options for `CBORBinaryToSACBTransformStream`.
 */
export type CBORBinaryToSACBTransformStreamOptions = Omit<CBORBinaryToSACBParserOptions, "handler">;

/**
 * A `TransformStream` that converts CBOR binary chunks (`Uint8Array`) into a stream of SACB events.
 */
export class CBORBinaryToSACBTransformStream extends TransformStream<Uint8Array, SACBEventInterface> {
  #parser: CBORBinaryToSACBParser;

  constructor(options: CBORBinaryToSACBTransformStreamOptions = {}) {
    let parser!: CBORBinaryToSACBParser;
    super({
      start: (controller) => {
        const handler = toHandler(controller);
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
): Partial<SACBHandler> {
  const enqueue = (event: SACBEventInterface) => controller.enqueue(event);
  return {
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
