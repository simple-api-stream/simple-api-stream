export * as events from "./event/index.js";

export type * as eventInterfaces from "./event-interface/index.js";
export type * as interfaces from "./interface/index.js";

import * as CBORBinaryToSACBEventWritableStreamModule from "./CBORBinaryToSACBEventWritableStream.js";
import * as CBORBinaryToSACBParserModule from "./CBORBinaryToSACBParser.js";
import * as CBORBinaryToSACBTransformStreamModule from "./CBORBinaryToSACBTransformStream.js";
import * as ObjectToSACBTransformStreamModule from "./ObjectToSACBTransformStream.js";
import * as ResolveToSACBReadableStreamModule from "./ResolveToSACBReadableStream.js";
import * as SACBToCBORBinaryTransformStreamModule from "./SACBToCBORBinaryTransformStream.js";
import * as SACBToObjectTransformStreamModule from "./SACBToObjectTransformStream.js";

/**
 * Namespace containing all CBOR stream and parser classes.
 */
export const streams = {
  ...CBORBinaryToSACBEventWritableStreamModule,
  ...CBORBinaryToSACBParserModule,
  ...CBORBinaryToSACBTransformStreamModule,
  ...ObjectToSACBTransformStreamModule,
  ...ResolveToSACBReadableStreamModule,
  ...SACBToCBORBinaryTransformStreamModule,
  ...SACBToObjectTransformStreamModule,
};

export {
  CBORBinaryToSACBEventWritableStream,
  type CBORBinaryToSACBEventWritableStreamOptions,
} from "./CBORBinaryToSACBEventWritableStream.js";
export {
  CBORBinaryToSACBParser,
  CBORBinaryToSACBParserError,
  type CBORBinaryToSACBParserAdditionalHandler,
  type CBORBinaryToSACBParserOptions,
  type CBORBinaryToSACBParserStatus,
} from "./CBORBinaryToSACBParser.js";
export {
  CBORBinaryToSACBTransformStream,
  type CBORBinaryToSACBTransformStreamOptions,
} from "./CBORBinaryToSACBTransformStream.js";
export {
  ObjectToSACBTransformStream,
  ObjectToSACBTransformStreamError,
  type CBORTagEncoder,
  type ObjectToSACBTransformStreamOptions,
  type ObjectToSACBUnsupportedHandler,
} from "./ObjectToSACBTransformStream.js";
export { ResolveToSACBReadableStream } from "./ResolveToSACBReadableStream.js";
export {
  SACBToCBORBinaryTransformStream,
  SACBToCBORBinaryTransformStreamError,
  type SACBToCBORBinaryTransformStreamOptions,
} from "./SACBToCBORBinaryTransformStream.js";
export {
  CBORSimpleValue,
  CBORTaggedValue,
  SACBToObjectTransformStream,
  SACBToObjectTransformStreamError,
  type CBORTagDecoder,
  type SACBToObjectTransformStreamOptions,
} from "./SACBToObjectTransformStream.js";
export {
  parseCBORResponse,
  type ParseCBORResponseOptions,
} from "./parseCBORResponse.js";
