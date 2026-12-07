import {
  EndDocumentEvent,
  EntryEvent,
  StartDocumentEvent,
} from "./event/index.js";
import type { TarEventInterface } from "./event-interface/index.js";
import {
  BinaryToEventParserError,
  TAR_BLOCK_SIZE,
  applyPaxHeaders,
  decodeTarHeader,
  isZeroBlock,
  parsePaxRecords,
} from "./header.js";

/**
 * Configuration options for `BinaryToEventTransformStream`.
 */
export type BinaryToEventTransformStreamOptions = {
  /** When `true`, omits `StartDocumentEvent` and `EndDocumentEvent` (default: `false`). */
  skipDocument?: boolean
  /** Maximum number of entries allowed before throwing `BinaryToEventParserError` (default: unlimited). */
  maxEntries?: number
  /** Maximum payload size in bytes allowed for a single entry (default: unlimited). */
  maxEntrySize?: number
  /** Maximum byte size allowed for PAX / GNU metadata extension blocks (default: `1048576` = 1 MiB). */
  maxMetaBytes?: number
};

const textDecoder = new TextDecoder("utf-8");

function paddingFor(size: number): number {
  const rem = size % TAR_BLOCK_SIZE;
  return rem === 0 ? 0 : TAR_BLOCK_SIZE - rem;
}

class PullByteSource {
  #chunk: Uint8Array | null = null;
  #offset = 0;
  #eof = false;
  #error: unknown = null;
  #hasError = false;
  #cancelled = false;

  #resolveWrite: (() => void) | null = null;
  #rejectWrite: ((err: unknown) => void) | null = null;
  #resolveRead: (() => void) | null = null;

  write(chunk: Uint8Array): Promise<void> {
    if (this.#cancelled) {
      return Promise.reject(new Error("Stream cancelled"));
    }
    if (chunk.byteLength === 0) {
      return Promise.resolve();
    }
    this.#chunk = chunk;
    this.#offset = 0;
    const notifyReader = this.#resolveRead;
    this.#resolveRead = null;
    notifyReader?.();

    return new Promise<void>((resolve, reject) => {
      this.#resolveWrite = resolve;
      this.#rejectWrite = reject;
    });
  }

  close(): void {
    this.#eof = true;
    const notifyReader = this.#resolveRead;
    this.#resolveRead = null;
    notifyReader?.();
  }

  abort(reason: unknown): void {
    this.#hasError = true;
    this.#error = reason;
    const notifyReader = this.#resolveRead;
    this.#resolveRead = null;
    notifyReader?.();
  }

  cancel(reason?: unknown): void {
    this.#cancelled = true;
    this.#chunk = null;
    const rejectW = this.#rejectWrite;
    this.#resolveWrite = null;
    this.#rejectWrite = null;
    rejectW?.(reason ?? new Error("Stream cancelled"));
  }

  async #ensureData(): Promise<boolean> {
    while (this.#chunk === null) {
      if (this.#hasError) throw this.#error;
      if (this.#eof) return false;
      await new Promise<void>((resolve) => {
        this.#resolveRead = resolve;
      });
    }
    return true;
  }

  #consumeCurrentIfExhausted(): void {
    if (this.#chunk !== null && this.#offset >= this.#chunk.byteLength) {
      this.#chunk = null;
      this.#offset = 0;
      const resolveW = this.#resolveWrite;
      this.#resolveWrite = null;
      this.#rejectWrite = null;
      resolveW?.();
    }
  }

  async readSome(maxBytes: number): Promise<Uint8Array<ArrayBuffer> | null> {
    const ok = await this.#ensureData();
    if (!ok) return null;
    const chunk = this.#chunk!;
    const take = Math.min(maxBytes, chunk.byteLength - this.#offset);
    const out = new Uint8Array(new ArrayBuffer(take));
    out.set(chunk.subarray(this.#offset, this.#offset + take));
    this.#offset += take;
    this.#consumeCurrentIfExhausted();
    return out;
  }

  async readExactOrEof(length: number): Promise<Uint8Array<ArrayBuffer> | null> {
    const ok = await this.#ensureData();
    if (!ok) return null;
    const out = new Uint8Array(new ArrayBuffer(length));
    let filled = 0;
    while (filled < length) {
      const piece = await this.readSome(length - filled);
      if (piece === null) {
        throw new BinaryToEventParserError(`Unexpected end of TAR stream (needed ${length} bytes, got ${filled})`);
      }
      out.set(piece, filled);
      filled += piece.byteLength;
    }
    return out;
  }

  async skipExact(length: number): Promise<void> {
    let remaining = length;
    while (remaining > 0) {
      const ok = await this.#ensureData();
      if (!ok) {
        throw new BinaryToEventParserError(`Unexpected end of TAR stream while skipping ${length} bytes`);
      }
      const chunk = this.#chunk!;
      const take = Math.min(remaining, chunk.byteLength - this.#offset);
      this.#offset += take;
      remaining -= take;
      this.#consumeCurrentIfExhausted();
    }
  }

  async drainToEnd(): Promise<void> {
    while (await this.#ensureData()) {
      this.#offset = this.#chunk!.byteLength;
      this.#consumeCurrentIfExhausted();
    }
  }
}

/**
 * Streaming TAR (POSIX USTAR / PAX / GNU) binary parser converting `Uint8Array` chunks into
 * pull-driven TAR events (`StartDocument`, `Entry`, `EndDocument`).
 *
 * Each `EntryEvent` exposes a pull-driven `ReadableStream<Uint8Array<ArrayBuffer>>` body with
 * end-to-end backpressure and implements `[Symbol.asyncDispose]()` for deterministic cleanup
 * with `for await (await using event of stream)`.
 */
export class BinaryToEventTransformStream
implements ReadableWritablePair<TarEventInterface, Uint8Array> {
  readonly readable: ReadableStream<TarEventInterface>;
  readonly writable: WritableStream<Uint8Array>;

  /**
   * Creates a new `BinaryToEventTransformStream`.
   *
   * @param options Optional parser limits and document framing configuration.
   */
  constructor(options?: BinaryToEventTransformStreamOptions) {
    const skipDocument = options?.skipDocument ?? false;
    const maxEntries = options?.maxEntries ?? Number.POSITIVE_INFINITY;
    const maxEntrySize = options?.maxEntrySize ?? Number.POSITIVE_INFINITY;
    const maxMetaBytes = options?.maxMetaBytes ?? 1024 * 1024;

    const source = new PullByteSource();
    let state: "init" | "entry" | "done" = skipDocument ? "entry" : "init";
    let entryCount = 0;
    let globalPax: Record<string, string> = {};
    let pendingPax: Record<string, string> | null = null;
    let pendingGnuName: string | null = null;
    let pendingGnuLink: string | null = null;
    let activeDrain: (() => Promise<void>) | null = null;

    this.writable = new WritableStream<Uint8Array>(
      {
        write(chunk) {
          return source.write(chunk);
        },
        close() {
          source.close();
        },
        abort(reason) {
          source.abort(reason);
        },
      },
      { highWaterMark: 1 },
    );

    this.readable = new ReadableStream<TarEventInterface>(
      {
        async pull(controller) {
          if (activeDrain) {
            const drain = activeDrain;
            activeDrain = null;
            await drain();
          }

          if (state === "init") {
            state = "entry";
            controller.enqueue(new StartDocumentEvent());
            return;
          }

          for (;;) {
            const block = await source.readExactOrEof(TAR_BLOCK_SIZE);
            if (block === null || isZeroBlock(block)) {
              await source.drainToEnd();
              state = "done";
              if (!skipDocument) {
                controller.enqueue(new EndDocumentEvent());
              }
              controller.close();
              return;
            }

            const { typeflag, header: rawHeader } = decodeTarHeader(block);

            if (typeflag === "x" || typeflag === "g" || typeflag === "L" || typeflag === "K") {
              if (rawHeader.size > maxMetaBytes) {
                throw new BinaryToEventParserError(
                  `TAR metadata block size (${rawHeader.size}) exceeds maxMetaBytes (${maxMetaBytes})`,
                );
              }
              const metaBytes = rawHeader.size > 0
                ? (await source.readExactOrEof(rawHeader.size))!
                : new Uint8Array(new ArrayBuffer(0));
              const pad = paddingFor(rawHeader.size);
              if (pad > 0) {
                await source.skipExact(pad);
              }

              if (typeflag === "x") {
                pendingPax = { ...(pendingPax ?? {}), ...parsePaxRecords(metaBytes) };
              }
              else if (typeflag === "g") {
                globalPax = { ...globalPax, ...parsePaxRecords(metaBytes) };
              }
              else {
                let end = metaBytes.byteLength;
                while (end > 0 && metaBytes[end - 1] === 0) {
                  end--;
                }
                const text = textDecoder.decode(metaBytes.subarray(0, end));
                if (typeflag === "L") {
                  pendingGnuName = text;
                }
                else {
                  pendingGnuLink = text;
                }
              }
              continue;
            }

            let header = rawHeader;
            const hasGlobalPax = Object.keys(globalPax).length > 0;
            if (hasGlobalPax || pendingPax !== null) {
              const merged = { ...globalPax, ...(pendingPax ?? {}) };
              pendingPax = null;
              header = applyPaxHeaders(header, merged);
            }
            if (pendingGnuName !== null) {
              header = { ...header, name: pendingGnuName };
              pendingGnuName = null;
            }
            if (pendingGnuLink !== null) {
              header = { ...header, linkname: pendingGnuLink };
              pendingGnuLink = null;
            }

            entryCount += 1;
            if (entryCount > maxEntries) {
              throw new BinaryToEventParserError(`TAR entry count exceeds maxEntries (${maxEntries})`);
            }
            if (header.size > maxEntrySize) {
              throw new BinaryToEventParserError(
                `TAR entry "${header.name}" size (${header.size}) exceeds maxEntrySize (${maxEntrySize})`,
              );
            }

            let remainingBody = header.size;
            let remainingPad = paddingFor(header.size);
            let bodyFinished = false;
            let bodyCtrl: ReadableStreamDefaultController<Uint8Array<ArrayBuffer>> | null = null;

            const drainRemaining = async (): Promise<void> => {
              if (bodyFinished) return;
              bodyFinished = true;
              const totalToSkip = remainingBody + remainingPad;
              remainingBody = 0;
              remainingPad = 0;
              if (bodyCtrl) {
                const ctrl = bodyCtrl;
                bodyCtrl = null;
                ctrl.close();
              }
              if (totalToSkip > 0) {
                await source.skipExact(totalToSkip);
              }
            };

            const body = new ReadableStream<Uint8Array<ArrayBuffer>>(
              {
                start(bodyController) {
                  bodyCtrl = bodyController;
                },
                async pull(bodyController) {
                  if (remainingBody === 0) {
                    bodyFinished = true;
                    bodyCtrl = null;
                    bodyController.close();
                    return;
                  }
                  const chunk = await source.readSome(remainingBody);
                  if (chunk === null) {
                    bodyFinished = true;
                    bodyCtrl = null;
                    throw new BinaryToEventParserError(
                      `Unexpected end of TAR entry "${header.name}" (${remainingBody} bytes remaining)`,
                    );
                  }
                  remainingBody -= chunk.byteLength;
                  bodyController.enqueue(chunk);
                  if (remainingBody === 0) {
                    bodyFinished = true;
                    bodyCtrl = null;
                    if (remainingPad > 0) {
                      const pad = remainingPad;
                      remainingPad = 0;
                      await source.skipExact(pad);
                    }
                    bodyController.close();
                  }
                },
                async cancel() {
                  bodyCtrl = null;
                  await drainRemaining();
                },
              },
              { highWaterMark: 0 },
            );

            activeDrain = drainRemaining;
            controller.enqueue(new EntryEvent(header, body, drainRemaining));
            return;
          }
        },
        cancel(reason) {
          source.cancel(reason);
        },
      },
      { highWaterMark: 0 },
    );
  }
}
