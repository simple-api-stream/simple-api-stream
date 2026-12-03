import {
  BinaryToEventParser,
  type BinaryToEventParserOptions,
} from "./BinaryToEventParser.js";
import type { SABEventInterface } from "./event-interface/index.js";
import type { SABHandler } from "./interface/index.js";

/**
 * Configuration options for `BinaryToEventWritableStream`.
 */
export type BinaryToEventWritableStreamOptions = BinaryToEventParserOptions;

/**
 * `WritableStream` that parses incoming BSON binary chunks and invokes callbacks on a `SABHandler`.
 */
export class BinaryToEventWritableStream extends WritableStream<Uint8Array> {
  /**
   * Creates a new `BinaryToEventWritableStream`.
   *
   * @param handler Callback handler receiving parsed SAB events.
   * @param options Optional parser configuration.
   */
  constructor(handler: SABHandler, options?: BinaryToEventWritableStreamOptions) {
    const dispatch = (event: SABEventInterface): void => {
      switch (event.name) {
        case "startDocument":
          handler.onStartDocument?.(event);
          break;
        case "endDocument":
          handler.onEndDocument?.(event);
          break;
        case "startMap":
          handler.onStartMap?.(event);
          break;
        case "endMap":
          handler.onEndMap?.(event);
          break;
        case "startArray":
          handler.onStartArray?.(event);
          break;
        case "endArray":
          handler.onEndArray?.(event);
          break;
        case "key":
          handler.onKey?.(event);
          break;
        case "valueDouble":
          handler.onValueDouble?.(event);
          break;
        case "valueString":
          handler.onValueString?.(event);
          break;
        case "valueBinary":
          handler.onValueBinary?.(event);
          break;
        case "valueUndefined":
          handler.onValueUndefined?.(event);
          break;
        case "valueObjectId":
          handler.onValueObjectId?.(event);
          break;
        case "valueBoolean":
          handler.onValueBoolean?.(event);
          break;
        case "valueDateTime":
          handler.onValueDateTime?.(event);
          break;
        case "valueNull":
          handler.onValueNull?.(event);
          break;
        case "valueRegExp":
          handler.onValueRegExp?.(event);
          break;
        case "valueDBPointer":
          handler.onValueDBPointer?.(event);
          break;
        case "valueJavaScript":
          handler.onValueJavaScript?.(event);
          break;
        case "valueSymbol":
          handler.onValueSymbol?.(event);
          break;
        case "startCodeWithScope":
          handler.onStartCodeWithScope?.(event);
          break;
        case "endCodeWithScope":
          handler.onEndCodeWithScope?.(event);
          break;
        case "valueInt32":
          handler.onValueInt32?.(event);
          break;
        case "valueTimestamp":
          handler.onValueTimestamp?.(event);
          break;
        case "valueInt64":
          handler.onValueInt64?.(event);
          break;
        case "valueDecimal128":
          handler.onValueDecimal128?.(event);
          break;
        case "valueMinKey":
          handler.onValueMinKey?.(event);
          break;
        case "valueMaxKey":
          handler.onValueMaxKey?.(event);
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
