import type { StreamEvent as SAJEventInterface } from "@simple-api-stream/json";
import type { SAIEventInterface } from "../event-interface/index.js";
import { EventToObjectTransformStream } from "../EventToObjectTransformStream.js";

function* emitValueAsSAJ(value: unknown): Generator<SAJEventInterface> {
  if (typeof value === "string") {
    yield { name: "value", type: "string", value };
    return;
  }
  yield { name: "startMap" };
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    yield { name: "key", key: k };
    yield* emitValueAsSAJ(v);
  }
  yield { name: "endMap" };
}

/**
 * Configuration options for `INIEventToJSONEventTransformStream`.
 */
export type INIEventToJSONEventTransformStreamOptions = {
  /** Wrap each emitted JSON document in `startDocument` / `endDocument` (default: `true`). */
  makeDocument?: boolean
};

/**
 * A `TransformStream` that converts SAI (Simple API for INI) events into SAJ (Simple API for JSON) events.
 */
export class INIEventToJSONEventTransformStream extends TransformStream<SAIEventInterface, SAJEventInterface> {
  /**
   * Creates a new `INIEventToJSONEventTransformStream`.
   * @param options Optional configuration for INI-to-JSON event conversion.
   */
  constructor(options?: INIEventToJSONEventTransformStreamOptions) {
    const makeDocument = options?.makeDocument ?? true;
    const reconstructor = new EventToObjectTransformStream<Record<string, unknown>>();
    const writer = reconstructor.writable.getWriter();
    const reader = reconstructor.readable.getReader();

    let controller_!: TransformStreamDefaultController<SAJEventInterface>;
    const pump = (async () => {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (makeDocument) {
          controller_.enqueue({ name: "startDocument", kind: "json" });
        }
        for (const sajEvent of emitValueAsSAJ(value)) {
          controller_.enqueue(sajEvent);
        }
        if (makeDocument) {
          controller_.enqueue({ name: "endDocument" });
        }
      }
    })();

    super({
      start: (controller) => {
        controller_ = controller;
      },
      transform: async (chunk) => {
        await writer.write(chunk);
      },
      flush: async () => {
        await writer.close();
        await pump;
      },
    });
  }
}
