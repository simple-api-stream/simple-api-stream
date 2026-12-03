import {
  EndDocumentEvent,
  EndPartEvent,
  PartBodyEvent,
  PartHeaderEvent,
  StartDocumentEvent,
  StartPartEvent,
} from "./event/index.js";
import type {
  MultipartEventInterface,
  MultipartResponseEventInterface,
} from "./event-interface/index.js";

/**
 * Configuration options for `ResponseToEventTransformStream`.
 */
export type ResponseToEventTransformStreamOptions = {
  /** When `true`, omits `StartDocumentEvent` and `EndDocumentEvent` (default: `false`). */
  skipDocument?: boolean
};

/**
 * Input accepted by `ResponseToEventTransformStream`: either Type 2 multipart events
 * (`StartDocument` / `PartResponse` / `EndDocument`) or plain Fetch `Response` instances.
 */
export type ResponseToEventInput = MultipartResponseEventInterface | Response;

type PendingWrite = {
  input: ResponseToEventInput
  resolve: () => void
  reject: (reason?: unknown) => void
};

function emptyByteStream(): ReadableStream<Uint8Array<ArrayBuffer>> {
  return new ReadableStream<Uint8Array<ArrayBuffer>>({
    start(controller) {
      controller.close();
    },
  });
}

function isPlainResponse(value: ResponseToEventInput): value is Response {
  return value instanceof Response;
}

/**
 * Transforms Type 2 `PartResponseEvent` streams (or plain Fetch `Response` streams)
 * into Type 1 multipart events (`StartDocument`, `StartPart`, `PartHeader`, `PartBody`, `EndPart`, `EndDocument`),
 * preserving end-to-end pull-driven backpressure and `await using` semantics.
 */
export class ResponseToEventTransformStream
implements ReadableWritablePair<MultipartEventInterface, ResponseToEventInput> {
  readonly readable: ReadableStream<MultipartEventInterface>;
  readonly writable: WritableStream<ResponseToEventInput>;

  /**
   * Creates a new `ResponseToEventTransformStream`.
   * @param options Configuration options for document event handling.
   */
  constructor(options?: ResponseToEventTransformStreamOptions) {
    const skipDocument = options?.skipDocument ?? false;

    let pendingWrite: PendingWrite | null = null;
    let writableClosed = false;
    let writableError: unknown = null;
    let hasWritableError = false;
    let readableCancelled = false;
    let cancelReason: unknown = undefined;
    let notifyPull: (() => void) | null = null;

    let startedDocument = false;
    let endedDocument = false;
    const queue: MultipartEventInterface[] = [];
    let heldAck: (() => void) | null = null;
    let activePartDispose: (() => Promise<void>) | null = null;

    const wakePull = (): void => {
      if (notifyPull) {
        const fn = notifyPull;
        notifyPull = null;
        fn();
      }
    };

    const releaseHeldAck = (): void => {
      if (heldAck) {
        const ack = heldAck;
        heldAck = null;
        ack();
      }
    };

    const nextIncoming = async (): Promise<
      | { done: true }
      | { done: false, input: ResponseToEventInput, ack: () => void }
    > => {
      for (;;) {
        if (pendingWrite) {
          const item = pendingWrite;
          pendingWrite = null;
          return { done: false, input: item.input, ack: item.resolve };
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

    const enqueuePart = (
      response: Response,
      headers: Headers,
      ack: () => void,
      upstreamDispose?: () => Promise<void>,
    ): void => {
      if (!startedDocument) {
        startedDocument = true;
        if (!skipDocument) {
          queue.push(new StartDocumentEvent());
        }
      }
      queue.push(new StartPartEvent());
      headers.forEach((value, key) => {
        queue.push(new PartHeaderEvent(key, value));
      });

      const body = response.body ?? emptyByteStream();
      heldAck = ack;

      let disposed = false;
      const dispose = async (): Promise<void> => {
        if (disposed) return;
        disposed = true;
        if (activePartDispose === dispose) {
          activePartDispose = null;
        }
        try {
          if (upstreamDispose) {
            await upstreamDispose();
          }
          else if (!body.locked) {
            await body.cancel();
          }
        }
        finally {
          releaseHeldAck();
        }
      };

      queue.push(new PartBodyEvent(body, dispose));
      // Hold dispose tracking until PartBodyEvent is emitted
      activePartDispose = dispose;
      queue.push(new EndPartEvent());
    };

    let partBodyEmitted = false;

    this.writable = new WritableStream<ResponseToEventInput>(
      {
        write(input) {
          if (readableCancelled) {
            return Promise.reject(new Error("Stream cancelled", { cause: cancelReason }));
          }
          return new Promise<void>((resolve, reject) => {
            pendingWrite = { input, resolve, reject };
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
          releaseHeldAck();
          wakePull();
        },
      },
      { highWaterMark: 1 },
    );

    this.readable = new ReadableStream<MultipartEventInterface>(
      {
        async pull(controller) {
          // If the consumer just finished a PartBody iteration without disposing, drain before EndPart.
          if (partBodyEmitted) {
            partBodyEmitted = false;
            if (activePartDispose) {
              const dispose = activePartDispose;
              activePartDispose = null;
              await dispose();
            }
            releaseHeldAck();
          }

          if (queue.length > 0) {
            const next = queue.shift()!;
            if (next.name === "partBody") {
              partBodyEmitted = true;
            }
            controller.enqueue(next);
            return;
          }

          for (;;) {
            const incoming = await nextIncoming();
            if (incoming.done) {
              if (startedDocument && !endedDocument) {
                endedDocument = true;
                if (!skipDocument) {
                  controller.enqueue(new EndDocumentEvent());
                  return;
                }
              }
              controller.close();
              return;
            }

            const { input, ack } = incoming;
            if (isPlainResponse(input)) {
              enqueuePart(input, input.headers, ack);
            }
            else if (input.name === "startDocument") {
              ack();
              if (!startedDocument) {
                startedDocument = true;
                if (!skipDocument) {
                  queue.push(new StartDocumentEvent());
                }
              }
            }
            else if (input.name === "partResponse") {
              enqueuePart(
                input.response,
                input.headers,
                ack,
                async () => {
                  await input[Symbol.asyncDispose]();
                },
              );
            }
            else {
              // endDocument
              ack();
              if (!startedDocument) {
                startedDocument = true;
                if (!skipDocument) {
                  queue.push(new StartDocumentEvent());
                }
              }
              if (!endedDocument) {
                endedDocument = true;
                if (!skipDocument) {
                  queue.push(new EndDocumentEvent());
                }
              }
            }

            if (queue.length > 0) {
              controller.enqueue(queue.shift()!);
              return;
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
          releaseHeldAck();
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
