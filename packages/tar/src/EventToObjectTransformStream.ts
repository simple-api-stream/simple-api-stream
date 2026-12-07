import type { TarEventInterface, TarHeader } from "./event-interface/index.js";
import { readAllBytes } from "./utils.js";

/**
 * Pull-driven TAR entry object emitted by `EventToObjectTransformStream` in default `"entry"` mode.
 * Implements `AsyncDisposable` so unread entries are deterministically drained with `await using`.
 */
export interface TarEntry extends AsyncDisposable {
  /** Decoded TAR entry header metadata. */
  readonly header: TarHeader
  /** Pull-driven readable byte stream for the entry payload. */
  readonly body: ReadableStream<Uint8Array<ArrayBuffer>>
  /** Consumes `body` and returns all payload bytes. */
  bytes(): Promise<Uint8Array<ArrayBuffer>>
  /** Consumes `body` and decodes the payload as UTF-8 text (or the specified encoding). */
  text(encoding?: string): Promise<string>
  /** Consumes `body` and parses the UTF-8 payload as JSON. */
  json<T = unknown>(): Promise<T>
}

/**
 * Buffered TAR entry object emitted by `EventToObjectTransformStream` in `"buffered"` mode.
 */
export interface TarBufferedEntry {
  /** Decoded TAR entry header metadata. */
  readonly header: TarHeader
  /** Complete buffered entry payload bytes. */
  readonly data: Uint8Array<ArrayBuffer>
}

/**
 * Output mode for `EventToObjectTransformStream`:
 * - `"entry"` (default): emits streaming `TarEntry` objects (O(1) memory, `AsyncDisposable`).
 * - `"buffered"`: buffers each entry payload into a `TarBufferedEntry` (`{ header, data }`).
 */
export type EventToObjectMode = "entry" | "buffered";

/** Options for default `"entry"` streaming mode. */
export type EventToObjectEntryOptions = {
  mode?: "entry"
};

/** Options for `"buffered"` mode. */
export type EventToObjectBufferedOptions = {
  mode: "buffered"
};

/**
 * Configuration options for `EventToObjectTransformStream`.
 */
export type EventToObjectTransformStreamOptions
  = EventToObjectEntryOptions
    | EventToObjectBufferedOptions;

/**
 * Error thrown by `EventToObjectTransformStream` when an invalid TAR event sequence is encountered.
 */
export class EventToObjectTransformStreamError extends Error {
  /**
   * Creates a new `EventToObjectTransformStreamError`.
   *
   * @param message Human-readable error description.
   * @param options Standard `ErrorOptions` (such as `cause`).
   */
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "EventToObjectTransformStreamError";
  }
}

/**
 * Instance type of `EventToObjectTransformStream`.
 */
export type EventToObjectTransformStream<T = TarEntry> = ReadableWritablePair<T, TarEventInterface>;

/**
 * Constructor type of `EventToObjectTransformStream` with mode-specific output type inference.
 */
export interface EventToObjectTransformStreamConstructor {
  new (): EventToObjectTransformStream<TarEntry>
  new (options: EventToObjectEntryOptions): EventToObjectTransformStream<TarEntry>
  new (options: EventToObjectBufferedOptions): EventToObjectTransformStream<TarBufferedEntry>
  new <T = TarEntry>(options?: EventToObjectTransformStreamOptions): EventToObjectTransformStream<T>
}

type PendingWrite = {
  event: TarEventInterface
  resolve: () => void
  reject: (reason?: unknown) => void
};

class EventToObjectTransformStreamImpl<T = TarEntry>
implements ReadableWritablePair<T, TarEventInterface> {
  readonly readable: ReadableStream<T>;
  readonly writable: WritableStream<TarEventInterface>;

  constructor(options?: EventToObjectTransformStreamOptions) {
    const mode: EventToObjectMode = options?.mode ?? "entry";
    let inDocument = false;

    // 1-slot rendezvous handoff between writable and readable so upstream pipeTo()
    // never prefetches the next EntryEvent (and prematurely drains the current body)
    // while the consumer is still reading a streaming TarEntry.
    let pendingWrite: PendingWrite | null = null;
    let writableClosed = false;
    let writableError: unknown = null;
    let hasWritableError = false;
    let readableCancelled = false;
    let cancelReason: unknown = undefined;
    let notifyPull: (() => void) | null = null;
    let heldWriteResolve: (() => void) | null = null;
    let activeEntryDispose: (() => Promise<void>) | null = null;

    const wakePull = (): void => {
      if (notifyPull) {
        const fn = notifyPull;
        notifyPull = null;
        fn();
      }
    };

    const releaseHeldWrite = (): void => {
      if (heldWriteResolve) {
        const resolve = heldWriteResolve;
        heldWriteResolve = null;
        resolve();
      }
    };

    const nextIncomingEvent = async (): Promise<
      | { done: true }
      | { done: false, event: TarEventInterface, ack: () => void }
    > => {
      for (;;) {
        if (pendingWrite) {
          const item = pendingWrite;
          pendingWrite = null;
          return { done: false, event: item.event, ack: item.resolve };
        }
        if (hasWritableError) {
          throw writableError;
        }
        if (writableClosed) {
          return { done: true };
        }
        await new Promise<void>((resolve) => {
          notifyPull = resolve;
        });
      }
    };

    this.writable = new WritableStream<TarEventInterface>(
      {
        write(event) {
          if (readableCancelled) {
            return Promise.reject(new Error("Stream cancelled", { cause: cancelReason }));
          }
          return new Promise<void>((resolve, reject) => {
            pendingWrite = { event, resolve, reject };
            wakePull();
          });
        },
        close() {
          writableClosed = true;
          wakePull();
        },
        abort(reason) {
          hasWritableError = true;
          writableError = reason;
          releaseHeldWrite();
          wakePull();
        },
      },
      { highWaterMark: 1 },
    );

    this.readable = new ReadableStream<T>(
      {
        async pull(controller) {
          if (activeEntryDispose) {
            const dispose = activeEntryDispose;
            activeEntryDispose = null;
            await dispose();
          }
          releaseHeldWrite();

          for (;;) {
            const incoming = await nextIncomingEvent();
            if (incoming.done) {
              if (inDocument) {
                throw new EventToObjectTransformStreamError(
                  "Unexpected end of stream before endDocument",
                );
              }
              controller.close();
              return;
            }

            const { event, ack } = incoming;
            switch (event.name) {
              case "startDocument":
                ack();
                if (inDocument) {
                  throw new EventToObjectTransformStreamError(
                    "Unexpected startDocument while already in document",
                  );
                }
                inDocument = true;
                break;

              case "endDocument":
                ack();
                if (!inDocument) {
                  throw new EventToObjectTransformStreamError(
                    "Unexpected endDocument outside document",
                  );
                }
                inDocument = false;
                break;

              case "entry": {
                if (mode === "buffered") {
                  const data = await readAllBytes(event.body);
                  ack();
                  const buffered: TarBufferedEntry = {
                    header: event.header,
                    data,
                  };
                  controller.enqueue(buffered as unknown as T);
                  return;
                }

                heldWriteResolve = ack;

                let disposed = false;
                const dispose = async (): Promise<void> => {
                  if (disposed) return;
                  disposed = true;
                  if (activeEntryDispose === dispose) {
                    activeEntryDispose = null;
                  }
                  try {
                    await event[Symbol.asyncDispose]();
                  }
                  finally {
                    releaseHeldWrite();
                  }
                };
                activeEntryDispose = dispose;

                const entry: TarEntry = {
                  header: event.header,
                  body: event.body,
                  bytes: () => readAllBytes(event.body),
                  text: async (encoding = "utf-8") => new TextDecoder(encoding).decode(await readAllBytes(event.body)),
                  json: async <J = unknown>() => JSON.parse(new TextDecoder("utf-8").decode(await readAllBytes(event.body))) as J,
                  [Symbol.asyncDispose]: dispose,
                };
                controller.enqueue(entry as unknown as T);
                return;
              }
            }
          }
        },
        async cancel(reason) {
          readableCancelled = true;
          cancelReason = reason;
          if (activeEntryDispose) {
            const dispose = activeEntryDispose;
            activeEntryDispose = null;
            await dispose();
          }
          releaseHeldWrite();
          if (pendingWrite) {
            const item = pendingWrite;
            pendingWrite = null;
            item.reject(reason);
          }
        },
      },
      { highWaterMark: 0 },
    );
  }
}

/**
 * A `ReadableWritablePair` transform stream that converts TAR events into streaming `TarEntry`
 * objects (default) or buffered `TarBufferedEntry` objects (`mode: "buffered"`).
 */
export const EventToObjectTransformStream: EventToObjectTransformStreamConstructor = EventToObjectTransformStreamImpl;
