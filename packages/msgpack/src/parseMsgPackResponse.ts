import {
  responseToByteStream,
  type ResponseToByteStreamOptions,
} from "@simple-api-stream/core";
import {
  MsgPackBinaryToSAMPTransformStream,
  type MsgPackBinaryToSAMPTransformStreamOptions,
} from "./MsgPackBinaryToSAMPTransformStream.js";
import {
  SAMPToObjectTransformStream,
  type SAMPToObjectTransformStreamOptions,
} from "./SAMPToObjectTransformStream.js";

/**
 * Configuration options for `parseMsgPackResponse`.
 */
export type ParseMsgPackResponseOptions = ResponseToByteStreamOptions & {
  /** Options forwarded to `MsgPackBinaryToSAMPTransformStream`. */
  parser?: MsgPackBinaryToSAMPTransformStreamOptions
  /** Options forwarded to `SAMPToObjectTransformStream`. */
  object?: SAMPToObjectTransformStreamOptions
};

const MSGPACK_MEDIA_TYPES = new Set([
  "application/msgpack",
  "application/vnd.msgpack",
  "application/x-msgpack",
]);

function isMsgPackMediaType(mediaType: string | null): boolean {
  if (!mediaType) return false;
  return MSGPACK_MEDIA_TYPES.has(mediaType) || mediaType.endsWith("+msgpack");
}

/**
 * Validates a Fetch `Response` (checking MessagePack `Content-Type` by default) and streams
 * reconstructed JavaScript values of type `T`.
 */
export function parseMsgPackResponse<T = unknown>(
  response: Response,
  options?: ParseMsgPackResponseOptions,
): ReadableStream<T> {
  return responseToByteStream(response, options, isMsgPackMediaType)
    .pipeThrough(new MsgPackBinaryToSAMPTransformStream(options?.parser))
    .pipeThrough(new SAMPToObjectTransformStream<T>(options?.object));
}
