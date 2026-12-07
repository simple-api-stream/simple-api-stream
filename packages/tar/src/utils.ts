/**
 * Error thrown by `normalizeTarPath` when a TAR entry path is unsafe (e.g. path traversal or NUL byte).
 */
export class TarPathError extends Error {
  /**
   * Creates a new `TarPathError`.
   *
   * @param message Human-readable description of the unsafe path.
   */
  constructor(message: string) {
    super(message);
    this.name = "TarPathError";
  }
}

/**
 * Normalizes a TAR entry path to a safe relative POSIX path:
 * - Converts backslashes (`\`) to `/`
 * - Strips leading `/` and `./` segments
 * - Collapses redundant `/` and `.` segments
 * - Rejects NUL bytes (`\0`), Windows drive prefixes (`C:`), and `..` traversal escaping the archive root
 *
 * @param rawPath Raw TAR entry path (`header.name`).
 */
export function normalizeTarPath(rawPath: string): string {
  if (rawPath.includes("\0")) {
    throw new TarPathError("TAR path contains a NUL byte");
  }
  const normalized = rawPath.replace(/\\/g, "/");
  const segments = normalized.split("/");
  const out: string[] = [];

  for (const seg of segments) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") {
      if (out.length === 0) {
        throw new TarPathError(`TAR path escapes archive root: ${rawPath}`);
      }
      out.pop();
      continue;
    }
    if (out.length === 0 && /^[A-Za-z]:/.test(seg)) {
      throw new TarPathError(`TAR path contains a drive prefix: ${rawPath}`);
    }
    out.push(seg);
  }

  return out.join("/");
}

/**
 * Creates a single-chunk (or empty) `ReadableStream<Uint8Array<ArrayBuffer>>` from a `Uint8Array`.
 *
 * @param data Byte buffer to expose as a readable stream.
 */
export function createByteStream(data: Uint8Array): ReadableStream<Uint8Array<ArrayBuffer>> {
  const copy = new Uint8Array(new ArrayBuffer(data.byteLength));
  copy.set(data);
  return new ReadableStream<Uint8Array<ArrayBuffer>>({
    start(controller) {
      if (copy.byteLength > 0) {
        controller.enqueue(copy);
      }
      controller.close();
    },
  });
}

/**
 * Reads all bytes from a `ReadableStream<Uint8Array>` into a single contiguous `Uint8Array<ArrayBuffer>`.
 *
 * @param stream Readable byte stream to consume.
 */
export async function readAllBytes(stream: ReadableStream<Uint8Array>): Promise<Uint8Array<ArrayBuffer>> {
  const chunks = await Array.fromAsync(stream);
  let total = 0;
  for (const c of chunks) {
    total += c.byteLength;
  }
  const out = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}
