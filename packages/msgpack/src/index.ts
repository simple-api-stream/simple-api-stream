export * as events from "./event/index.js";

export type * as eventInterfaces from "./event-interface/index.js";
export type * as interfaces from "./interface/index.js";

import * as MsgPackBinaryToSAMPEventWritableStreamModule from "./MsgPackBinaryToSAMPEventWritableStream.js";
import * as MsgPackBinaryToSAMPParserModule from "./MsgPackBinaryToSAMPParser.js";
import * as MsgPackBinaryToSAMPTransformStreamModule from "./MsgPackBinaryToSAMPTransformStream.js";
import * as ObjectToSAMPTransformStreamModule from "./ObjectToSAMPTransformStream.js";
import * as ResolveToSAMPReadableStreamModule from "./ResolveToSAMPReadableStream.js";
import * as SAMPToMsgPackBinaryTransformStreamModule from "./SAMPToMsgPackBinaryTransformStream.js";
import * as SAMPToObjectTransformStreamModule from "./SAMPToObjectTransformStream.js";

/**
 * Namespace containing all MessagePack stream and parser classes.
 */
export const streams = {
  ...MsgPackBinaryToSAMPEventWritableStreamModule,
  ...MsgPackBinaryToSAMPParserModule,
  ...MsgPackBinaryToSAMPTransformStreamModule,
  ...ObjectToSAMPTransformStreamModule,
  ...ResolveToSAMPReadableStreamModule,
  ...SAMPToMsgPackBinaryTransformStreamModule,
  ...SAMPToObjectTransformStreamModule,
};

export {
  MsgPackBinaryToSAMPEventWritableStream,
  type MsgPackBinaryToSAMPEventWritableStreamOptions,
} from "./MsgPackBinaryToSAMPEventWritableStream.js";
export {
  MsgPackBinaryToSAMPParser,
  MsgPackBinaryToSAMPParserError,
  type MsgPackBinaryToSAMPParserAdditionalHandler,
  type MsgPackBinaryToSAMPParserOptions,
  type MsgPackBinaryToSAMPParserStatus,
} from "./MsgPackBinaryToSAMPParser.js";
export {
  MsgPackBinaryToSAMPTransformStream,
  type MsgPackBinaryToSAMPTransformStreamOptions,
} from "./MsgPackBinaryToSAMPTransformStream.js";
export {
  ObjectToSAMPTransformStream,
  ObjectToSAMPTransformStreamError,
  type MsgPackExtEncoder,
  type ObjectToSAMPTransformStreamOptions,
  type ObjectToSAMPUnsupportedHandler,
} from "./ObjectToSAMPTransformStream.js";
export { ResolveToSAMPReadableStream } from "./ResolveToSAMPReadableStream.js";
export {
  SAMPToMsgPackBinaryTransformStream,
  SAMPToMsgPackBinaryTransformStreamError,
  type SAMPToMsgPackBinaryTransformStreamOptions,
} from "./SAMPToMsgPackBinaryTransformStream.js";
export {
  MsgPackExtValue,
  SAMPToObjectTransformStream,
  SAMPToObjectTransformStreamError,
  type MsgPackExtDecoder,
  type SAMPToObjectTransformStreamOptions,
} from "./SAMPToObjectTransformStream.js";
export {
  parseMsgPackResponse,
  type ParseMsgPackResponseOptions,
} from "./parseMsgPackResponse.js";
