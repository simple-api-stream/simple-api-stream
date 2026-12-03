import type { IncomingMessage, ServerResponse } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import {
  EventToTextTransformStream,
  ObjectToEventTransformStream,
} from "@simple-api-stream/json";
import type { JobEvent } from "./types.ts";

const RS = "\u001E"; // RFC 7464 Record Separator

const STEPS = [
  "Validating input data...",
  "Extracting target records...",
  "Running aggregation...",
  "Generating report...",
  "Saving to storage...",
];

/**
 * Wraps each serialized JSON document chunk into an RFC 7464 JSON Text Sequence record (RS + JSON + LF).
 */
class JsonSeqFrameTransformStream extends TransformStream<string, string> {
  constructor() {
    super({
      transform(jsonText, controller) {
        controller.enqueue(`${RS}${jsonText}\n`);
      },
    });
  }
}

function createJobProgressStream(signal: AbortSignal): ReadableStream<JobEvent> {
  const startedAt = Date.now();
  let index = 0;

  return new ReadableStream<JobEvent>({
    async pull(controller) {
      if (signal.aborted) {
        controller.close();
        return;
      }

      if (index < STEPS.length) {
        const message = STEPS[index];
        index++;
        controller.enqueue({
          type: "progress",
          step: index,
          total: STEPS.length,
          percent: Math.round((index / STEPS.length) * 100),
          message,
        });

        try {
          await delay(700, undefined, { signal });
        }
        catch {
          controller.close();
        }
        return;
      }

      controller.enqueue({
        type: "done",
        elapsedMs: Date.now() - startedAt,
        processedItems: 1250,
      });
      controller.close();
    },
  });
}

export async function handleJobRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const abortController = new AbortController();
  req.on("close", () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  });

  res.writeHead(200, {
    "Content-Type": "application/json-seq; charset=utf-8",
    "Cache-Control": "no-cache",
    "X-Accel-Buffering": "no",
  });

  const byteStream = createJobProgressStream(abortController.signal)
    .pipeThrough(new ObjectToEventTransformStream<JobEvent>())
    .pipeThrough(new EventToTextTransformStream({ summarize: "document" }))
    .pipeThrough(new JsonSeqFrameTransformStream())
    .pipeThrough(new TextEncoderStream());

  try {
    for await (const chunk of byteStream) {
      if (abortController.signal.aborted) break;
      res.write(chunk);
    }
  }
  finally {
    res.end();
  }
}
