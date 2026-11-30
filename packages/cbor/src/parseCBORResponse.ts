import {
  parseMediaType,
  responseToByteStream,
  type ResponseToByteStreamOptions,
} from "@simple-api-stream/core";
import {
  CBORBinaryToSACBTransformStream,
  type CBORBinaryToSACBTransformStreamOptions,
} from "./CBORBinaryToSACBTransformStream.js";
import {
  SACBToObjectTransformStream,
  type SACBToObjectTransformStreamOptions,
} from "./SACBToObjectTransformStream.js";

/**
 * Configuration options for `parseCBORResponse`.
 */
export type ParseCBORResponseOptions = ResponseToByteStreamOptions & {
  /** Options forwarded to `CBORBinaryToSACBTransformStream`. */
  parser?: CBORBinaryToSACBTransformStreamOptions
  /** Options forwarded to `SACBToObjectTransformStream`. */
  object?: SACBToObjectTransformStreamOptions
};

function isCBORMediaType(mediaType: string | null): boolean {
  if (!mediaType) return false;
  return mediaType === "application/cbor"
    || mediaType === "application/cbor-seq"
    || mediaType.endsWith("+cbor");
}

/**
 * Validates a Fetch `Response` (checking CBOR `Content-Type` by default) and streams
 * reconstructed JavaScript values of type `T`.
 * Automatically enables `multiple: true` for `application/cbor-seq` responses unless explicitly overridden.
 */
export function parseCBORResponse<T = unknown>(
  response: Response,
  options?: ParseCBORResponseOptions,
): ReadableStream<T> {
  const byteStream = responseToByteStream(response, options, isCBORMediaType);
  const mediaType = parseMediaType(response.headers.get("content-type"));
  const autoMultiple = mediaType === "application/cbor-seq";

  const parserOptions: CBORBinaryToSACBTransformStreamOptions = {
    multiple: autoMultiple,
    ...options?.parser,
  };
  const objectOptions: SACBToObjectTransformStreamOptions = {
    multiple: parserOptions.multiple,
    ...options?.object,
  };

  return byteStream
    .pipeThrough(new CBORBinaryToSACBTransformStream(parserOptions))
    .pipeThrough(new SACBToObjectTransformStream<T>(objectOptions));
}
