import type { TarHeader } from "./TarHeader.js";

/**
 * Event emitted for each entry in a TAR archive stream, pairing decoded `header` metadata
 * with a pull-driven `body` stream and `AsyncDisposable` cleanup.
 */
export interface EntryTarEventInterface extends AsyncDisposable {
  readonly name: "entry"
  /** Decoded entry header metadata. */
  readonly header: TarHeader
  /** Pull-driven readable byte stream for the entry payload (`header.size` bytes). */
  readonly body: ReadableStream<Uint8Array<ArrayBuffer>>
}
