import {
  responseToByteStream,
  type ResponseLike,
  type ResponseToByteStreamOptions,
} from "@simple-api-stream/core";
import {
  BinaryToEventTransformStream,
  type BinaryToEventTransformStreamOptions,
} from "./BinaryToEventTransformStream.js";
import {
  EventToObjectTransformStream,
  type EventToObjectBufferedOptions,
  type EventToObjectEntryOptions,
  type EventToObjectTransformStreamOptions,
  type TarBufferedEntry,
  type TarEntry,
} from "./EventToObjectTransformStream.js";

/**
 * Gzip decompression mode for `parseResponse`:
 * - `"auto"` (default): peeks the first 2 bytes and decompresses via `DecompressionStream("gzip")` if gzip magic bytes (`0x1f 0x8b`) are detected.
 * - `true`: always decompresses via `DecompressionStream("gzip")`.
 * - `false`: reads raw uncompressed TAR bytes.
 */
export type TarGzipMode = boolean | "auto";

type ParseResponseBaseOptions = ResponseToByteStreamOptions & {
  /** Gzip handling mode (default: `"auto"` — auto-detects `.tar.gz` / `.tgz` via magic bytes `0x1f 0x8b`). */
  gzip?: TarGzipMode
  /** Options forwarded to `BinaryToEventTransformStream`. */
  parser?: BinaryToEventTransformStreamOptions
};

/**
 * Configuration options for `parseResponse`.
 */
export type ParseResponseOptions = ParseResponseBaseOptions & {
  /** Options forwarded to `EventToObjectTransformStream` (`mode: "entry" | "buffered"`). */
  object?: EventToObjectTransformStreamOptions
};

const TAR_MEDIA_TYPES = new Set([
  "application/x-tar",
  "application/tar",
  "application/gzip",
  "application/x-gzip",
  "application/x-gtar",
  "application/x-compressed-tar",
  "application/octet-stream",
]);

function isTarMediaType(mediaType: string | null): boolean {
  return mediaType !== null && TAR_MEDIA_TYPES.has(mediaType);
}

function maybeAutoGunzip(
  input: ReadableStream<Uint8Array<ArrayBuffer>>,
): ReadableStream<Uint8Array<ArrayBuffer>> {
  const upstreamReader = input.getReader();
  let activeReader: ReadableStreamDefaultReader<Uint8Array<ArrayBuffer>> = upstreamReader;
  let initialized = false;

  return new ReadableStream<Uint8Array<ArrayBuffer>>({
    async pull(controller) {
      if (!initialized) {
        initialized = true;
        const headChunks: Uint8Array<ArrayBuffer>[] = [];
        let headLen = 0;

        while (headLen < 2) {
          const { done, value } = await upstreamReader.read();
          if (done) break;
          if (value.byteLength === 0) continue;
          headChunks.push(value);
          headLen += value.byteLength;
        }

        if (headLen === 0) {
          controller.close();
          return;
        }

        const firstByte = headChunks[0][0];
        const secondByte = headChunks[0].byteLength > 1 ? headChunks[0][1] : headChunks[1]?.[0];
        const isGzip = firstByte === 0x1f && secondByte === 0x8b;

        const replayed = new ReadableStream<Uint8Array<ArrayBuffer>>({
          start(replayController) {
            for (const c of headChunks) {
              replayController.enqueue(c);
            }
          },
          async pull(replayController) {
            const { done, value } = await upstreamReader.read();
            if (done) {
              replayController.close();
              return;
            }
            replayController.enqueue(value);
          },
          async cancel(reason) {
            await upstreamReader.cancel(reason);
          },
        });

        const output = isGzip
          ? replayed.pipeThrough(new DecompressionStream("gzip"))
          : replayed;
        activeReader = output.getReader();
      }

      const { done, value } = await activeReader.read();
      if (done) {
        controller.close();
        return;
      }
      controller.enqueue(value);
    },
    async cancel(reason) {
      await activeReader.cancel(reason);
    },
  });
}

/**
 * Validates a Fetch `Response`, `Request`, or compatible `{ headers, body }` object
 * (auto-decompressing `.tar.gz` / `.tgz` by default) and streams `TarEntry` (or `TarBufferedEntry`) objects.
 *
 * @param response Fetch `Response`, `Request`, or compatible `{ headers, body }` object.
 * @param options Optional response validation, gzip handling, parser, and reconstruction options.
 */
export function parseResponse(
  response: ResponseLike,
  options?: ParseResponseBaseOptions & { object?: EventToObjectEntryOptions },
): ReadableStream<TarEntry>;
export function parseResponse(
  response: ResponseLike,
  options: ParseResponseBaseOptions & { object: EventToObjectBufferedOptions },
): ReadableStream<TarBufferedEntry>;
export function parseResponse<T = TarEntry>(
  response: ResponseLike,
  options?: ParseResponseOptions,
): ReadableStream<T>;
export function parseResponse<T = TarEntry>(
  response: ResponseLike,
  options?: ParseResponseOptions,
): ReadableStream<T> {
  const rawBytes = responseToByteStream(response, options, isTarMediaType);
  const gzipMode = options?.gzip ?? "auto";
  const tarBytes = gzipMode === true
    ? rawBytes.pipeThrough(new DecompressionStream("gzip"))
    : gzipMode === "auto"
      ? maybeAutoGunzip(rawBytes)
      : rawBytes;

  return tarBytes
    .pipeThrough(new BinaryToEventTransformStream(options?.parser))
    .pipeThrough(new EventToObjectTransformStream<T>(options?.object));
}
