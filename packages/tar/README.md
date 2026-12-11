# @simple-api-stream/tar

Streaming **TAR (POSIX USTAR / PAX / GNU)** binary parser and serializer with pull-driven per-entry `ReadableStream` bodies, `await using` (`AsyncDisposable`) cleanup, and automatic `.tar.gz` (`.tgz`) decompression built on the [Web Streams API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Streams_API).

- Zero external runtime dependencies
- Supports POSIX USTAR, PAX extended headers (`x` / `g` for long paths, UTF-8 names, >8 GiB sizes, sub-second `mtime`), and GNU LongName / LongLink (`L` / `K`)
- Pull-driven per-entry `ReadableStream<Uint8Array<ArrayBuffer>>` bodies with end-to-end backpressure and `await using` (`AsyncDisposable`) automatic draining for skipped entries
- Composes seamlessly with Web Standard `DecompressionStream("gzip")` / `CompressionStream("gzip")` (and `parseResponse` auto-detects gzip magic bytes `0x1f 0x8b` by default!)
- Built-in path traversal guard helper (`normalizeTarPath`)

## Installation

```bash
npm install @simple-api-stream/tar
```

Requires Node.js **>= 24** or any runtime supporting Web Streams and async iteration of `ReadableStream`. The `await using` cleanup APIs additionally require `AsyncDisposable` (`Symbol.asyncDispose`) support.

## Quick Start

```ts
import { normalizeTarPath, parseResponse } from "@simple-api-stream/tar";

const response = await fetch("https://example.com/archive.tar.gz");

// Auto-detects gzip (.tar.gz / .tgz) and streams entries with O(1) memory
for await (await using entry of parseResponse(response)) {
  const safePath = normalizeTarPath(entry.header.name);
  if (entry.header.type === "file" && safePath.endsWith(".json")) {
    console.log(safePath, await entry.json());
  }
  // Unread entries are automatically drained on scope exit via `await using`!
}
```

Or build a `.tar.gz` archive imperatively and stream it directly:

```ts
import {
  EventToBinaryTransformStream,
  ResolveToEventReadableStream,
} from "@simple-api-stream/tar";

const tarGzStream = new ResolveToEventReadableStream((r) => {
  r.startDocument();
  r.directory("docs/");
  r.file("docs/hello.txt", "Hello, TAR!");
  r.endDocument();
})
  .pipeThrough(new EventToBinaryTransformStream())
  .pipeThrough(new CompressionStream("gzip"));
```

For full options and usage examples, see the [root README](../../README.md).

## See Also

- [POSIX.1-2001 `pax` Archive Format (USTAR & PAX Extended Headers)](https://pubs.opengroup.org/onlinepubs/9699919799/utilities/pax.html)
- [GNU Tar Archive Format](https://www.gnu.org/software/tar/manual/html_node/Standard.html)
- [WHATWG Compression Streams Standard](https://compression.spec.whatwg.org/)
- [WHATWG Streams Standard](https://streams.spec.whatwg.org/)

## License

[MIT](./LICENSE)
