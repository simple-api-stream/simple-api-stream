import {
  EndDocumentEvent,
  PartResponseEvent,
  StartDocumentEvent,
} from "./event/index.js";
import type {
  MultipartEventInterface,
  MultipartResponseEventInterface,
} from "./event-interface/index.js";
import { parseContentDisposition } from "./utils.js";

/**
 * Configuration options for `EventToResponseTransformStream`.
 */
export type EventToResponseTransformStreamOptions = {
  /** When `true`, omits `StartDocumentEvent` and `EndDocumentEvent` (default: `false`). */
  skipDocument?: boolean
};

type PendingWrite = {
  event: MultipartEventInterface
  resolve: () => void
  reject: (reason?: unknown) => void
};

/**
 * Transforms Type 1 multipart events (`StartPart`, `PartHeader`, `PartBody`, `EndPart`)
 * into Type 2 `PartResponseEvent` objects wrapping each part's headers and streaming body
 * as a standard Fetch `Response` with `[Symbol.asyncDispose]()` support.
 */
export class EventToResponseTransformStream
implements ReadableWritablePair<MultipartResponseEventInterface, MultipartEventInterface> {
  readonly readable: ReadableStream<MultipartResponseEventInterface>;
  readonly writable: WritableStream<MultipartEventInterface>;

  /**
   * Creates a new `EventToResponseTransformStream`.
   * @param options Configuration options for document event handling.
   */
  constructor(options?: EventToResponseTransformStreamOptions) {
    const skipDocument = options?.skipDocument ?? false;

    // 1-slot rendezvous handoff between writable and readable:
    // write(event) does not resolve until readable.pull() consumes the event
    // (and for PartBody, not until the resulting PartResponse is finished/disposed),
    // preventing upstream pipeTo() from prematurely pulling EndPart while a body is being read.
    let pendingWrite: PendingWrite | null = null;
    let writableClosed = false;
    let writableError: unknown = null;
    let hasWritableError = false;
    let readableCancelled = false;
    let cancelReason: unknown = undefined;
    let notifyPull: (() => void) | null = null;
    let heldPartWriteResolve: (() => void) | null = null;
    let activePartDispose: (() => Promise<void>) | null = null;
    let currentHeaders = new Headers();

    const wakePull = (): void => {
      if (notifyPull) {
        const fn = notifyPull;
        notifyPull = null;
        fn();
      }
    };

    const releaseHeldPartWrite = (): void => {
      if (heldPartWriteResolve) {
        const resolve = heldPartWriteResolve;
        heldPartWriteResolve = null;
        resolve();
      }
    };

    const nextIncomingEvent = async (): Promise<
      | { done: true }
      | { done: false, event: MultipartEventInterface, ack: () => void }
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

    this.writable = new WritableStream<MultipartEventInterface>(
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
          releaseHeldPartWrite();
          wakePull();
        },
      },
      { highWaterMark: 1 },
    );

    this.readable = new ReadableStream<MultipartResponseEventInterface>(
      {
        async pull(controller) {
          if (activePartDispose) {
            const dispose = activePartDispose;
            activePartDispose = null;
            await dispose();
          }
          releaseHeldPartWrite();

          for (;;) {
            const incoming = await nextIncomingEvent();
            if (incoming.done) {
              controller.close();
              return;
            }

            const { event, ack } = incoming;
            switch (event.name) {
              case "startDocument":
                ack();
                if (!skipDocument) {
                  controller.enqueue(new StartDocumentEvent());
                  return;
                }
                break;

              case "endDocument":
                ack();
                if (!skipDocument) {
                  controller.enqueue(new EndDocumentEvent());
                  return;
                }
                break;

              case "startPart":
                ack();
                currentHeaders = new Headers();
                break;

              case "partHeader":
                ack();
                currentHeaders.append(event.key, event.value);
                break;

              case "partBody": {
                const headers = currentHeaders;
                currentHeaders = new Headers();
                const disposition = parseContentDisposition(headers.get("content-disposition"));
                const contentType = headers.get("content-type") ?? undefined;
                const response = new Response(event.body, { headers });

                // Hold `ack` until this PartResponse is disposed or the next pull() runs
                heldPartWriteResolve = ack;

                let disposed = false;
                const dispose = async (): Promise<void> => {
                  if (disposed) return;
                  disposed = true;
                  if (activePartDispose === dispose) {
                    activePartDispose = null;
                  }
                  try {
                    await event[Symbol.asyncDispose]();
                  }
                  finally {
                    releaseHeldPartWrite();
                  }
                };
                activePartDispose = dispose;

                controller.enqueue(new PartResponseEvent({
                  response,
                  headers,
                  fieldName: disposition?.name,
                  filename: disposition?.filename,
                  contentType,
                  dispose,
                }));
                return;
              }

              case "endPart":
                ack();
                break;
            }
          }
        },
        async cancel(reason) {
          readableCancelled = true;
          cancelReason = reason;
          if (activePartDispose) {
            const dispose = activePartDispose;
            activePartDispose = null;
            await dispose();
          }
          releaseHeldPartWrite();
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
