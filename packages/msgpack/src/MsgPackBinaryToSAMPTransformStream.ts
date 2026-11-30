import type { SAMPEventInterface } from "./event-interface/index.js";
import type { SAMPHandler } from "./interface/index.js";
import {
  MsgPackBinaryToSAMPParser,
  type MsgPackBinaryToSAMPParserAdditionalHandler,
  type MsgPackBinaryToSAMPParserOptions,
} from "./MsgPackBinaryToSAMPParser.js";

/**
 * Configuration options for `MsgPackBinaryToSAMPTransformStream`.
 */
export type MsgPackBinaryToSAMPTransformStreamOptions = Omit<MsgPackBinaryToSAMPParserOptions, "handler"> & {
  /** Optional debug lifecycle hooks (`onParseBefore`, `onParseAfter`, `onParseLoopBefore`, `onParseLoopAfter`). */
  handler?: Partial<MsgPackBinaryToSAMPParserAdditionalHandler>
};

/**
 * A `TransformStream` that converts MessagePack binary chunks (`Uint8Array`) into a stream of SAMP events.
 */
export class MsgPackBinaryToSAMPTransformStream extends TransformStream<Uint8Array, SAMPEventInterface> {
  #parser: MsgPackBinaryToSAMPParser;

  constructor(options: MsgPackBinaryToSAMPTransformStreamOptions = {}) {
    let parser!: MsgPackBinaryToSAMPParser;
    super({
      start: (controller) => {
        const handler = toHandler(controller, options.handler ?? {});
        parser = new MsgPackBinaryToSAMPParser({ ...options, handler });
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
  additional: Partial<MsgPackBinaryToSAMPParserAdditionalHandler>,
): Partial<SAMPHandler & MsgPackBinaryToSAMPParserAdditionalHandler> {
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
