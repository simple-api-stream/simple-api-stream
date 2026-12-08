# Browser OPFS → TAR.GZ Streaming Export Example

A browser-only example showing how to stage, edit, and extract individual files in the Origin Private File System (OPFS) and stream them directly into a `.tar.gz` archive using `@simple-api-stream/tar` and `CompressionStream("gzip")` — without buffering the archive in memory.

## How it works

1. **Stage & manage files in OPFS (`opfs.ts`)**:
   - Individual files (sample text/JSON, a 4 MiB generated binary file, custom notes, or imported local files) are written into a dedicated OPFS workspace directory.
   - Staged files and directories can be **renamed/moved** (`renameWorkspaceEntry`, using `FileSystemFileHandle.move()` when available with a streaming copy fallback) or **deleted** (`deleteWorkspaceEntry`) right in the workspace table.
   - You can also **extract an existing `.tar` or `.tar.gz` archive directly into OPFS** (`extractTarArchiveToWorkspace`), using `parseResponse(..., { gzip: "auto" })` + `normalizeTarPath()` + streaming `entry.body.pipeTo(writable)` — so you can round-trip an exported archive right back into the workspace.
   - Because TAR headers require each entry's exact byte size up front, staging in OPFS gives every file a known `file.size`, `file.lastModified`, and lazy `file.stream()`.
2. **Stream OPFS → `.tar.gz` with byte progress (`createTarGzStreamFromWorkspace`)**:
   - A pull-driven `ReadableStream<TarEntryInput>` opens each OPFS file only when downstream pulls, piping through `ObjectToEventTransformStream` → `EventToBinaryTransformStream` → `CompressionStream("gzip")`.
   - A lightweight `TransformStream` byte counter drives the `<progress>` bar and byte readout (`XX% (loaded / total)`) across seeding, importing, extracting, and exporting.
3. **Export without RAM buffering (`client.ts` + `sw/sw.ts`)**:
   - **Save As… (`showSaveFilePicker()`)**: Pipes the `.tar.gz` stream directly into `FileSystemWritableFileStream` (Chrome / Edge in a top-level browser tab — embedded webviews such as IDE preview panes may block file editing).
   - **Download via Service Worker**: Transfers the `ReadableStream` to the TypeScript Service Worker (`sw/sw.ts`, built to `/sw.js` at the root by Vite) via `postMessage(..., [stream, port2])` and serves it from a `fetch` handler as an attachment download (Chrome / Edge / Firefox / Safari 27+; falls back to the OPFS staging download below if transferable streams are unavailable).
   - **Download via OPFS Staging (no Service Worker)**: Streams the `.tar.gz` output into a disk-backed OPFS staging file (`stageExportFile`), then downloads it through `URL.createObjectURL(file)` + `<a download>`. The `File` returned by `getFile()` is a lazy on-disk reference, so the browser streams it from disk without buffering the archive in RAM. Works in every OPFS-capable browser — including environments where Service Workers are unavailable (e.g. StackBlitz WebContainers) — at the cost of a two-phase export (stage fully, then download) and temporary double disk usage. Because the download lazily reads the staging file, it is **not** deleted right after the download starts; `cleanupExportStaging()` removes leftovers on the next page load instead.

## Running locally

```bash
cd examples/tar-browser-archive
npm install
npm run dev
```

Open the URL printed by Vite (typically `http://localhost:5173`) in a standard browser tab, click **Seed Sample Files**, and then click any of the export buttons.

## Try it online

[Open in StackBlitz](https://stackblitz.com/github/simple-api-stream/simple-api-stream/tree/main/examples/tar-browser-archive)
