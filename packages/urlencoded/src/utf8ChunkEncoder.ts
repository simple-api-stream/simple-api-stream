const textEncoder = new TextEncoder();

/**
 * Incremental UTF-8 encoder for string chunks that preserves surrogate pairs split across chunk boundaries.
 */
export class Utf8ChunkEncoder {
  #pendingHighSurrogate = "";

  /**
   * Encodes a string chunk into UTF-8 bytes, holding back a trailing lone high surrogate for the next chunk.
   *
   * @param chunk Incoming string chunk.
   */
  encode(chunk: string): Uint8Array {
    if (chunk.length === 0) return new Uint8Array(0);
    let input = this.#pendingHighSurrogate + chunk;
    this.#pendingHighSurrogate = "";
    const lastCode = input.charCodeAt(input.length - 1);
    if (lastCode >= 0xd800 && lastCode <= 0xdbff) {
      this.#pendingHighSurrogate = input.slice(-1);
      input = input.slice(0, -1);
    }
    return input.length > 0 ? textEncoder.encode(input) : new Uint8Array(0);
  }

  /**
   * Flushes any trailing lone high surrogate at end of stream.
   */
  flush(): Uint8Array {
    if (this.#pendingHighSurrogate.length === 0) return new Uint8Array(0);
    const pending = this.#pendingHighSurrogate;
    this.#pendingHighSurrogate = "";
    return textEncoder.encode(pending);
  }
}
