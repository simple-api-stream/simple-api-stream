import type {
  MultipartEventInterface,
  MultipartResponseEventInterface,
} from "./event-interface/index.js";

/**
 * Configuration options for `EventToBinaryTransformStream`.
 */
export type EventToBinaryTransformStreamOptions = {
  /** Multipart boundary string (auto-generated if omitted). */
  boundary?: string
};

/**
 * Union of multipart event types accepted by `EventToBinaryTransformStream`.
 */
export type SerializableMultipartEvent = MultipartEventInterface | MultipartResponseEventInterface;

const textEncoder = new TextEncoder();
const CRLF = textEncoder.encode("\r\n");

function generateBoundary(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let hex = "";
  for (const b of bytes) {
    hex += b.toString(16).padStart(2, "0");
  }
  return `----simple-api-stream-${hex}`;
}

/**
 * Serializes Type 1 (`StartPart` / `PartHeader` / `PartBody` / `EndPart`) or Type 2 (`PartResponse`)
 * multipart events back into a `Uint8Array` byte stream with full backpressure support.
 */
export class EventToBinaryTransformStream
  extends TransformStream<SerializableMultipartEvent, Uint8Array<ArrayBuffer>> {
  readonly boundary: string;

  /**
   * Creates a new `EventToBinaryTransformStream`.
   * @param options Configuration options such as an explicit multipart boundary.
   */
  constructor(options?: EventToBinaryTransformStreamOptions) {
    const boundary = options?.boundary ?? generateBoundary();
    if (boundary.length === 0) {
      throw new Error("Multipart boundary must be a non-empty string");
    }

    const openingBoundary = textEncoder.encode(`--${boundary}\r\n`);
    const closingBoundary = textEncoder.encode(`--${boundary}--\r\n`);

    let wroteClosingBoundary = false;

    const pipeBody = async (
      body: ReadableStream<Uint8Array>,
      controller: TransformStreamDefaultController<Uint8Array<ArrayBuffer>>,
    ): Promise<void> => {
      const reader = body.getReader();
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value.length > 0) {
            const copy = new Uint8Array(new ArrayBuffer(value.length));
            copy.set(value);
            controller.enqueue(copy);
          }
        }
      }
      finally {
        reader.releaseLock();
      }
    };

    super({
      async transform(event, controller) {
        switch (event.name) {
          case "startDocument":
            break;

          case "startPart":
            controller.enqueue(openingBoundary);
            break;

          case "partHeader":
            controller.enqueue(textEncoder.encode(`${event.key}: ${event.value}\r\n`));
            break;

          case "partBody":
            controller.enqueue(CRLF);
            await pipeBody(event.body, controller);
            break;

          case "endPart":
            controller.enqueue(CRLF);
            break;

          case "partResponse": {
            controller.enqueue(openingBoundary);
            event.headers.forEach((value, key) => {
              controller.enqueue(textEncoder.encode(`${key}: ${value}\r\n`));
            });
            controller.enqueue(CRLF);
            if (event.response.body) {
              await pipeBody(event.response.body, controller);
            }
            controller.enqueue(CRLF);
            break;
          }

          case "endDocument":
            if (!wroteClosingBoundary) {
              wroteClosingBoundary = true;
              controller.enqueue(closingBoundary);
            }
            break;
        }
      },
      flush(controller) {
        if (!wroteClosingBoundary) {
          wroteClosingBoundary = true;
          controller.enqueue(closingBoundary);
        }
      },
    });

    this.boundary = boundary;
  }

  /**
   * Returns a `Content-Type` header value for this serializer's boundary
   * (e.g. `multipart/form-data; boundary=...`).
   * @param subtype Multipart subtype (default: `"form-data"`).
   */
  getContentType(subtype = "form-data"): string {
    return `multipart/${subtype}; boundary=${this.boundary}`;
  }
}
