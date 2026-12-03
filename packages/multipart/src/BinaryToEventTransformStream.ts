import {
  EndDocumentEvent,
  EndPartEvent,
  PartBodyEvent,
  PartHeaderEvent,
  StartDocumentEvent,
  StartPartEvent,
} from "./event/index.js";
import type { MultipartEventInterface } from "./event-interface/index.js";

/**
 * Configuration options for `BinaryToEventTransformStream`.
 */
export type BinaryToEventTransformStreamOptions = {
  /** Multipart boundary string (without the leading `--`). */
  boundary: string
  /** When `true`, omits `StartDocumentEvent` and `EndDocumentEvent` (default: `false`). */
  skipDocument?: boolean
  /** Maximum byte length allowed for a single part's header block (default: `65536`). */
  maxHeaderBytes?: number
};

const CR = 0x0d;
const LF = 0x0a;
const DASH = 0x2d;
const SPACE = 0x20;
const TAB = 0x09;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder("utf-8");

function concatBytes(a: Uint8Array<ArrayBuffer>, b: Uint8Array): Uint8Array<ArrayBuffer> {
  if (a.length === 0) {
    const copy = new Uint8Array(new ArrayBuffer(b.length));
    copy.set(b);
    return copy;
  }
  const out = new Uint8Array(new ArrayBuffer(a.length + b.length));
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

function indexOfBytes(haystack: Uint8Array, needle: Uint8Array, fromIndex = 0): number {
  const nLen = needle.length;
  const limit = haystack.length - nLen;
  if (limit < fromIndex) return -1;
  const first = needle[0];
  outer: for (let i = fromIndex; i <= limit; i++) {
    if (haystack[i] !== first) continue;
    for (let j = 1; j < nLen; j++) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return i;
  }
  return -1;
}

type AfterBoundaryResult =
  | { kind: "need-more" }
  | { kind: "not-boundary" }
  | { kind: "closing", consumedEnd: number }
  | { kind: "next-part", consumedEnd: number };

function checkAfterBoundary(buf: Uint8Array, afterIdx: number, eof: boolean): AfterBoundaryResult {
  // Closing boundary: "--"
  if (afterIdx + 1 < buf.length && buf[afterIdx] === DASH && buf[afterIdx + 1] === DASH) {
    return { kind: "closing", consumedEnd: afterIdx + 2 };
  }
  if (afterIdx + 1 === buf.length && buf[afterIdx] === DASH && !eof) {
    return { kind: "need-more" };
  }

  // Optional linear whitespace (SP / HTAB) followed by CRLF or LF
  let pos = afterIdx;
  while (pos < buf.length && (buf[pos] === SPACE || buf[pos] === TAB)) {
    pos++;
  }
  if (pos >= buf.length) {
    return eof ? { kind: "not-boundary" } : { kind: "need-more" };
  }
  if (buf[pos] === CR) {
    if (pos + 1 >= buf.length) {
      return eof ? { kind: "not-boundary" } : { kind: "need-more" };
    }
    if (buf[pos + 1] === LF) {
      return { kind: "next-part", consumedEnd: pos + 2 };
    }
    return { kind: "not-boundary" };
  }
  if (buf[pos] === LF) {
    return { kind: "next-part", consumedEnd: pos + 1 };
  }
  return { kind: "not-boundary" };
}

type ParserState =
  | "init"
  | "start-part"
  | "headers"
  | "body"
  | "end-part"
  | "end-document"
  | "done";

/**
 * Streaming multipart binary parser that converts `Uint8Array` chunks into
 * Type 1 multipart events (`StartDocument`, `StartPart`, `PartHeader`, `PartBody`, `EndPart`, `EndDocument`).
 *
 * Each `PartBodyEvent` exposes a pull-driven `ReadableStream<Uint8Array<ArrayBuffer>>` that applies
 * end-to-end backpressure to the upstream byte source and implements `[Symbol.asyncDispose]()`
 * for deterministic cleanup with `for await (await using event of stream)`.
 */
export class BinaryToEventTransformStream
implements ReadableWritablePair<MultipartEventInterface, Uint8Array> {
  readonly readable: ReadableStream<MultipartEventInterface>;
  readonly writable: WritableStream<Uint8Array>;

  /**
   * Creates a new `BinaryToEventTransformStream`.
   * @param options Configuration options including the multipart boundary.
   */
  constructor(options: BinaryToEventTransformStreamOptions) {
    const boundary = options.boundary;
    if (!boundary || boundary.length === 0) {
      throw new Error("Multipart boundary must be a non-empty string");
    }
    const skipDocument = options.skipDocument ?? false;
    const maxHeaderBytes = options.maxHeaderBytes ?? 64 * 1024;
    const dashBoundary = textEncoder.encode(`--${boundary}`);

    const bytePipe = new TransformStream<Uint8Array, Uint8Array>(
      undefined,
      { highWaterMark: 1 },
      { highWaterMark: 0 },
    );
    this.writable = bytePipe.writable;

    const byteReader = bytePipe.readable.getReader();

    let buf: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(0));
    let eof = false;
    let state: ParserState = "init";
    let closingBoundaryReached = false;

    const pendingHeaders: PartHeaderEvent[] = [];
    let pendingHeaderIndex = 0;

    let activeBodyDone = true;
    let activeBodyController: ReadableStreamDefaultController<Uint8Array<ArrayBuffer>> | null = null;
    let activeBodyBytesEmitted = 0;
    let activeBodyDrainPromise: Promise<void> | null = null;

    const readMore = async (): Promise<boolean> => {
      const result = await byteReader.read();
      if (result.done) {
        eof = true;
        return false;
      }
      if (result.value.length > 0) {
        buf = concatBytes(buf, result.value);
      }
      return true;
    };

    const findInitialBoundary = async (): Promise<"part" | "closing"> => {
      let searchFrom = 0;
      for (;;) {
        const idx = indexOfBytes(buf, dashBoundary, searchFrom);
        if (idx !== -1) {
          const validStart
            = idx === 0
              || (idx >= 2 && buf[idx - 2] === CR && buf[idx - 1] === LF)
              || (idx >= 1 && buf[idx - 1] === LF);
          if (validStart) {
            const after = checkAfterBoundary(buf, idx + dashBoundary.length, eof);
            if (after.kind === "need-more") {
              await readMore();
              continue;
            }
            if (after.kind === "closing") {
              buf = buf.slice(after.consumedEnd);
              return "closing";
            }
            if (after.kind === "next-part") {
              buf = buf.slice(after.consumedEnd);
              return "part";
            }
          }
          searchFrom = idx + 1;
          continue;
        }

        // Discard preamble bytes that cannot be part of "\r\n--boundary"
        const keep = dashBoundary.length + 2;
        if (buf.length > keep) {
          buf = buf.slice(buf.length - keep);
          searchFrom = 0;
        }
        const gotMore = await readMore();
        if (!gotMore) {
          throw new Error("Unexpected end of multipart stream: opening boundary not found");
        }
      }
    };

    const readPartHeaders = async (): Promise<void> => {
      pendingHeaders.length = 0;
      pendingHeaderIndex = 0;

      // Read header block up to empty line (\r\n\r\n, \n\n, or leading \r\n / \n)
      let headerEnd = -1;
      let bodyStart = -1;

      for (;;) {
        if (buf.length >= 2 && buf[0] === CR && buf[1] === LF) {
          headerEnd = 0;
          bodyStart = 2;
          break;
        }
        if (buf.length >= 1 && buf[0] === LF) {
          headerEnd = 0;
          bodyStart = 1;
          break;
        }

        // Scan for CRLFCRLF or LFLF (or mixed LFCRLF / CRLFLF)
        for (let i = 0; i < buf.length; i++) {
          if (buf[i] === LF) {
            if (i + 1 < buf.length && buf[i + 1] === LF) {
              headerEnd = i > 0 && buf[i - 1] === CR ? i - 1 : i;
              bodyStart = i + 2;
              break;
            }
            if (i + 2 < buf.length && buf[i + 1] === CR && buf[i + 2] === LF) {
              headerEnd = i > 0 && buf[i - 1] === CR ? i - 1 : i;
              bodyStart = i + 3;
              break;
            }
          }
        }
        if (headerEnd !== -1) break;

        if (buf.length > maxHeaderBytes) {
          throw new Error(`Multipart part headers exceeded maximum size of ${maxHeaderBytes} bytes`);
        }
        const gotMore = await readMore();
        if (!gotMore) {
          throw new Error("Unexpected end of multipart stream while reading part headers");
        }
      }

      if (headerEnd > maxHeaderBytes) {
        throw new Error(`Multipart part headers exceeded maximum size of ${maxHeaderBytes} bytes`);
      }

      const headerBytes = buf.slice(0, headerEnd);
      buf = buf.slice(bodyStart);

      if (headerBytes.length > 0) {
        const headerText = textDecoder.decode(headerBytes);
        const rawLines = headerText.split(/\r?\n/);
        const unfoldedLines: string[] = [];
        for (const line of rawLines) {
          if ((line.startsWith(" ") || line.startsWith("\t")) && unfoldedLines.length > 0) {
            unfoldedLines[unfoldedLines.length - 1] += " " + line.trim();
          }
          else {
            unfoldedLines.push(line);
          }
        }
        for (const line of unfoldedLines) {
          const colon = line.indexOf(":");
          if (colon === -1) continue;
          const key = line.slice(0, colon).trim();
          const value = line.slice(colon + 1).trim();
          if (key.length > 0) {
            pendingHeaders.push(new PartHeaderEvent(key, value));
          }
        }
      }
    };

    /**
     * Pulls the next body chunk for the active part.
     * Returns `null` when the part body has reached its terminating boundary.
     */
    const pullNextBodyChunk = async (): Promise<Uint8Array<ArrayBuffer> | null> => {
      let searchFrom = 0;
      for (;;) {
        const idx = indexOfBytes(buf, dashBoundary, searchFrom);
        if (idx !== -1) {
          let delimStart = -1;
          if (idx >= 2 && buf[idx - 2] === CR && buf[idx - 1] === LF) {
            delimStart = idx - 2;
          }
          else if (idx >= 1 && buf[idx - 1] === LF) {
            delimStart = idx - 1;
          }
          else if (idx === 0 && activeBodyBytesEmitted === 0) {
            delimStart = 0;
          }

          if (delimStart !== -1) {
            const after = checkAfterBoundary(buf, idx + dashBoundary.length, eof);
            if (after.kind === "need-more") {
              if (delimStart > 0) {
                const chunk = buf.slice(0, delimStart);
                buf = buf.slice(delimStart);
                activeBodyBytesEmitted += chunk.length;
                return chunk;
              }
              await readMore();
              continue;
            }
            if (after.kind === "closing" || after.kind === "next-part") {
              if (delimStart > 0) {
                const chunk = buf.slice(0, delimStart);
                buf = buf.slice(delimStart);
                activeBodyBytesEmitted += chunk.length;
                return chunk;
              }
              buf = buf.slice(after.consumedEnd);
              closingBoundaryReached = after.kind === "closing";
              activeBodyDone = true;
              return null;
            }
          }
          searchFrom = idx + 1;
          continue;
        }

        const safeEnd = buf.length - (dashBoundary.length + 2);
        if (safeEnd > 0) {
          const chunk = buf.slice(0, safeEnd);
          buf = buf.slice(safeEnd);
          activeBodyBytesEmitted += chunk.length;
          return chunk;
        }

        const gotMore = await readMore();
        if (!gotMore) {
          activeBodyDone = true;
          throw new Error("Unexpected end of multipart stream: missing closing boundary");
        }
      }
    };

    const drainActiveBody = (): Promise<void> => {
      if (activeBodyDone) return Promise.resolve();
      if (activeBodyDrainPromise) return activeBodyDrainPromise;

      activeBodyDrainPromise = (async () => {
        try {
          while (!activeBodyDone) {
            await pullNextBodyChunk();
          }
        }
        finally {
          if (activeBodyController) {
            activeBodyController.close();
            activeBodyController = null;
          }
          activeBodyDrainPromise = null;
        }
      })();

      return activeBodyDrainPromise;
    };

    const createPartBodyEvent = (): PartBodyEvent => {
      activeBodyDone = false;
      activeBodyBytesEmitted = 0;
      activeBodyDrainPromise = null;

      const bodyStream = new ReadableStream<Uint8Array<ArrayBuffer>>(
        {
          start(controller) {
            activeBodyController = controller;
          },
          async pull(controller) {
            const chunk = await pullNextBodyChunk();
            if (chunk === null) {
              activeBodyController = null;
              controller.close();
            }
            else {
              controller.enqueue(chunk);
            }
          },
          async cancel() {
            activeBodyController = null;
            await drainActiveBody();
          },
        },
        { highWaterMark: 0 },
      );

      return new PartBodyEvent(bodyStream, drainActiveBody);
    };

    this.readable = new ReadableStream<MultipartEventInterface>(
      {
        async pull(controller) {
          // Ensure any previous part's body is completely drained before advancing
          if (!activeBodyDone) {
            await drainActiveBody();
          }

          for (;;) {
            if (state === "init") {
              const found = await findInitialBoundary();
              closingBoundaryReached = found === "closing";
              state = closingBoundaryReached ? "end-document" : "start-part";
              if (!skipDocument) {
                controller.enqueue(new StartDocumentEvent());
                return;
              }
              continue;
            }

            if (state === "start-part") {
              await readPartHeaders();
              state = "headers";
              controller.enqueue(new StartPartEvent());
              return;
            }

            if (state === "headers") {
              if (pendingHeaderIndex < pendingHeaders.length) {
                const header = pendingHeaders[pendingHeaderIndex++];
                controller.enqueue(header);
                return;
              }
              state = "body";
              continue;
            }

            if (state === "body") {
              const bodyEvent = createPartBodyEvent();
              state = "end-part";
              controller.enqueue(bodyEvent);
              return;
            }

            if (state === "end-part") {
              state = closingBoundaryReached ? "end-document" : "start-part";
              controller.enqueue(new EndPartEvent());
              return;
            }

            if (state === "end-document") {
              state = "done";
              if (!skipDocument) {
                controller.enqueue(new EndDocumentEvent());
                return;
              }
              continue;
            }

            // state === "done"
            // Drain/cancel any epilogue bytes cleanly
            await byteReader.cancel();
            controller.close();
            return;
          }
        },
        async cancel(reason) {
          activeBodyDone = true;
          activeBodyController = null;
          await byteReader.cancel(reason);
        },
      },
      { highWaterMark: 0 },
    );
  }
}
