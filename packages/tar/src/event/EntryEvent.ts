import type { EntryTarEventInterface, TarHeader } from "../event-interface/index.js";
import { TarEvent } from "./TarEvent.js";

/**
 * Event name constant for TAR entry events.
 */
export const TAR_ENTRY_EVENT_TYPE = "entry";

/**
 * Concrete event representing a TAR archive entry with decoded header metadata
 * and a pull-driven `ReadableStream` body.
 */
export class EntryEvent extends TarEvent<typeof TAR_ENTRY_EVENT_TYPE> implements EntryTarEventInterface {
  header: TarHeader;
  body: ReadableStream<Uint8Array<ArrayBuffer>>;
  #dispose: () => Promise<void>;

  /**
   * Creates a new `EntryEvent`.
   *
   * @param header Decoded TAR entry header metadata.
   * @param body Readable byte stream for the entry payload.
   * @param dispose Optional async cleanup callback invoked on `[Symbol.asyncDispose]()`.
   */
  constructor(
    header: TarHeader,
    body: ReadableStream<Uint8Array<ArrayBuffer>>,
    dispose?: () => Promise<void>,
  ) {
    super(TAR_ENTRY_EVENT_TYPE);
    this.header = header;
    this.body = body;
    this.#dispose = dispose ?? (async () => {
      if (!body.locked) {
        await body.cancel();
      }
    });
  }

  override async [Symbol.asyncDispose](): Promise<void> {
    await this.#dispose();
  }
}
