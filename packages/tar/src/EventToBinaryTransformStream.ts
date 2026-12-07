import type { TarEventInterface } from "./event-interface/index.js";
import { TAR_BLOCK_SIZE, encodeTarHeaderBlocks } from "./header.js";

/**
 * Error thrown by `EventToBinaryTransformStream` when an invalid TAR event sequence or entry size mismatch is encountered.
 */
export class EventToBinaryTransformStreamError extends Error {
  /**
   * Creates a new `EventToBinaryTransformStreamError`.
   *
   * @param message Human-readable error description.
   * @param options Standard `ErrorOptions` (such as `cause`).
   */
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "EventToBinaryTransformStreamError";
  }
}

const EOF_TRAILER = new Uint8Array(new ArrayBuffer(TAR_BLOCK_SIZE * 2));

/**
 * A `TransformStream` that serializes TAR events into 512-byte-aligned TAR binary chunks (`Uint8Array`),
 * automatically emitting POSIX PAX extended headers when needed and appending the standard 1024-byte EOF trailer.
 */
export class EventToBinaryTransformStream extends TransformStream<TarEventInterface, Uint8Array<ArrayBuffer>> {
  constructor() {
    let inDocument = false;
    let hasEntries = false;

    super({
      async transform(event, controller) {
        switch (event.name) {
          case "startDocument":
            if (inDocument) {
              throw new EventToBinaryTransformStreamError("Unexpected startDocument while already in document");
            }
            inDocument = true;
            hasEntries = false;
            return;
          case "endDocument":
            if (!inDocument) {
              throw new EventToBinaryTransformStreamError("Unexpected endDocument outside document");
            }
            inDocument = false;
            hasEntries = false;
            controller.enqueue(new Uint8Array(EOF_TRAILER));
            return;
          case "entry": {
            hasEntries = true;
            const headerBlocks = encodeTarHeaderBlocks(event.header);
            controller.enqueue(headerBlocks);

            let written = 0;
            const reader = event.body.getReader();
            try {
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                if (value.byteLength === 0) continue;
                written += value.byteLength;
                if (written > event.header.size) {
                  throw new EventToBinaryTransformStreamError(
                    `TAR entry "${event.header.name}" body exceeded declared size (${event.header.size})`,
                  );
                }
                const copy = new Uint8Array(new ArrayBuffer(value.byteLength));
                copy.set(value);
                controller.enqueue(copy);
              }
            }
            finally {
              reader.releaseLock();
            }

            if (written !== event.header.size) {
              throw new EventToBinaryTransformStreamError(
                `TAR entry "${event.header.name}" body size (${written}) does not match declared size (${event.header.size})`,
              );
            }

            const rem = written % TAR_BLOCK_SIZE;
            if (rem !== 0) {
              controller.enqueue(new Uint8Array(new ArrayBuffer(TAR_BLOCK_SIZE - rem)));
            }
          }
        }
      },
      flush(controller) {
        if (inDocument) {
          throw new EventToBinaryTransformStreamError("Unexpected end of stream before endDocument");
        }
        if (hasEntries) {
          controller.enqueue(new Uint8Array(EOF_TRAILER));
          hasEntries = false;
        }
      },
    });
  }
}
