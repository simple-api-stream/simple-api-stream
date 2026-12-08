/// <reference lib="webworker" />

/**
 * Service Worker that serves transferred ReadableStreams as browser downloads.
 *
 * The page posts `{ type: "register-download", id, filename, stream }` with
 * `[stream, ackPort]` in the transfer list, waits for the `"ok"` ack, and then
 * navigates an `<a href="/__download/<id>">` link so the browser's native
 * download manager streams the `.tar.gz` directly to disk.
 */

const sw = globalThis as unknown as ServiceWorkerGlobalScope;

type PendingDownload = {
  filename: string
  stream: BodyInit
};

const pendingDownloads = new Map<string, PendingDownload>();

/**
 * Builds an RFC 5987-safe Content-Disposition header value for attachment downloads.
 *
 * @param filename Suggested download filename.
 */
function buildContentDisposition(filename: string): string {
  const asciiFallback = filename.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  const encoded = encodeURIComponent(filename);
  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
}

function handleMessage(rawData: unknown, ports: readonly MessagePort[]): void {
  if (!rawData || typeof rawData !== "object") {
    return;
  }

  const data = rawData as Record<string, unknown>;
  if (
    data.type === "register-download"
    && typeof data.id === "string"
    && typeof data.filename === "string"
    && data.stream instanceof ReadableStream
  ) {
    pendingDownloads.set(data.id, {
      filename: data.filename,
      stream: data.stream,
    });
    ports[0]?.postMessage("ok");
  }
}

sw.addEventListener("install", () => {
  void sw.skipWaiting();
});

sw.addEventListener("activate", (event) => {
  event.waitUntil(sw.clients.claim());
});

sw.addEventListener("message", (event) => {
  handleMessage(event.data, event.ports);
});

sw.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  const prefix = "/__download/";
  if (!url.pathname.startsWith(prefix)) {
    return;
  }

  const id = decodeURIComponent(url.pathname.slice(prefix.length));
  const entry = pendingDownloads.get(id);
  if (!entry) {
    return;
  }
  pendingDownloads.delete(id);

  event.respondWith(
    new Response(entry.stream, {
      headers: {
        "Content-Type": "application/gzip",
        "Content-Disposition": buildContentDisposition(entry.filename),
        "Cache-Control": "no-store",
      },
    }),
  );
});
