# Browser OPFS → TAR.GZ Streaming Export Example

A browser-only example showing how to stage individual files in the Origin Private File System (OPFS) and stream them directly into a `.tar.gz` archive using `@simple-api-stream/tar` and `CompressionStream("gzip")` — without buffering the archive in memory.

## How it works

1. **Stage files in OPFS (`opfs.ts`)**:
   - Individual files (sample text/JSON, a 4 MiB generated binary file, custom notes, or imported local files) are written into a dedicated OPFS workspace directory.
   - You can also **extract an existing `.tar` or `.tar.gz` archive directly into OPFS** (`extractTarArchiveToWorkspace`), using `parseResponse(..., { gzip: "auto" })` + `normalizeTarPath()` + streaming `entry.body.pipeTo(writable)` — so you can round-trip an exported archive right back into the workspace.
   - Because TAR headers require each entry's exact byte size up front, staging in OPFS gives every file a known `file.size`, `file.lastModified`, and lazy `file.stream()`.
2. **Stream OPFS → `.tar.gz` (`createTarGzStreamFromWorkspace`)**:
   - A pull-driven `ReadableStream<TarEntryInput>` opens each OPFS file only when downstream pulls, piping through `ObjectToEventTransformStream` → `EventToBinaryTransformStream` → `CompressionStream("gzip")`.
3. **Export without RAM buffering (`client.ts` + `sw/sw.ts`)**:
   - **Save As… (`showSaveFilePicker()`)**: Pipes the `.tar.gz` stream directly into `FileSystemWritableFileStream` (Chrome / Edge).
   - **Download via Service Worker**: Transfers the `ReadableStream` to the TypeScript Service Worker (`sw/sw.ts`, built to `/sw.js` at the root by Vite) via `postMessage(..., [stream, port2])` and serves it from a `fetch` handler as an attachment download (Chrome / Edge / Firefox / Safari 27+; falls back to a `Blob` download if transferable streams are unavailable).

## Running locally

```bash
cd examples/tar-browser-archive
npm install
npm run dev
```

Open the URL printed by Vite (typically `http://localhost:5173`), click **Seed Sample Files**, and then click either export button.

## Try it online

[Open in StackBlitz](https://stackblitz.com/github/simple-api-stream/simple-api-stream/tree/main/examples/tar-browser-archive)
