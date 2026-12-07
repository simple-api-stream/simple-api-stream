# Streaming TAR Example

List entries in a `.tar`, `.tar.gz`, or `.tgz` archive without buffering the whole archive or any entry body in memory. The example reads each entry body chunk by chunk, counts its bytes, and prints its normalized path.

It uses Node.js 24 or later, Fetch-compatible Web Streams, and `@simple-api-stream/tar` 2.2.0. Gzip compression is detected automatically from the input bytes.

## Run

```bash
cd examples/tar-streaming
npm install
npm run create-archive
npm start -- sample.tar.gz
```

`create-archive` generates a local `.tar.gz` containing a JSON file and an 8 MiB generated binary entry, using `@simple-api-stream/tar` and the standard `CompressionStream`. You can also pass your own archive path to `npm start`; uncompressed `.tar` files are supported too.

The listing example does not extract files. `normalizeTarPath()` rejects paths that escape the archive root, but safe extraction also requires careful handling of symlinks and the destination directory.

## What to notice

- `Readable.toWeb(createReadStream(...))` adapts Node's file stream to the Web Streams API.
- `parseResponse()` accepts a `{ headers, body }` object and detects gzip from the magic bytes, even though the example uses the generic `application/octet-stream` content type.
- Each entry body is consumed incrementally. `await using` disposes each entry when its loop iteration ends, including entries a caller chooses to skip.
