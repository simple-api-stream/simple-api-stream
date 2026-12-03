import {
  BinaryToEventParser,
  type BinaryToEventParserOptions,
} from "./BinaryToEventParser.js";
import type { SAPBEventInterface } from "./event-interface/index.js";
import type { SAPBHandler } from "./interface/index.js";

/**
 * Configuration options for `BinaryToEventWritableStream`.
 */
export type BinaryToEventWritableStreamOptions = BinaryToEventParserOptions;

/**
 * `WritableStream` that parses incoming Protobuf wire-format chunks and invokes callbacks on a `SAPBHandler`.
 */
export class BinaryToEventWritableStream extends WritableStream<Uint8Array> {
  /**
   * Creates a new `BinaryToEventWritableStream`.
   *
   * @param handler Callback handler receiving parsed SAPB events.
   * @param options Optional parser configuration.
   */
  constructor(handler: SAPBHandler, options?: BinaryToEventWritableStreamOptions) {
    const dispatch = (event: SAPBEventInterface): void => {
      switch (event.name) {
        case "startDocument":
          handler.onStartDocument?.(event);
          break;
        case "endDocument":
          handler.onEndDocument?.(event);
          break;
        case "startMessage":
          handler.onStartMessage?.(event);
          break;
        case "endMessage":
          handler.onEndMessage?.(event);
          break;
        case "fieldVarint":
          handler.onFieldVarint?.(event);
          break;
        case "fieldFixed64":
          handler.onFieldFixed64?.(event);
          break;
        case "fieldLengthDelimited":
          handler.onFieldLengthDelimited?.(event);
          break;
        case "fieldFixed32":
          handler.onFieldFixed32?.(event);
          break;
        case "startGroup":
          handler.onStartGroup?.(event);
          break;
        case "endGroup":
          handler.onEndGroup?.(event);
          break;
      }
    };

    const parser = new BinaryToEventParser(dispatch, options);
    super({
      write(chunk) {
        parser.write(chunk);
      },
      close() {
        parser.end();
      },
    });
  }
}
