import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import {
  EventToTextTransformStream,
  ObjectToEventTransformStream,
} from "@simple-api-stream/json";
import type { JobEvent } from "./types.d.ts";

const RS = "\u001E"; // RFC 7464 Record Separator

const STEPS = [
  "入力データを検証中...",
  "対象レコードを抽出中...",
  "集計処理を実行中...",
  "レポートを生成中...",
  "ストレージへ保存中...",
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

async function handleJobRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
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

const indexHtmlPath = new URL("./index.html", import.meta.url);
const clientJsPath = new URL("./client.js", import.meta.url);
const port = Number(process.env.PORT ?? 3000);

async function handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
    const html = await readFile(indexHtmlPath, "utf-8");
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(html);
    return;
  }

  if (req.method === "GET" && req.url === "/client.js") {
    const js = await readFile(clientJsPath, "utf-8");
    res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8" });
    res.end(js);
    return;
  }

  if (req.method === "POST" && req.url === "/api/job") {
    await handleJobRequest(req, res);
    return;
  }

  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Not Found");
}

const server = createServer((req, res) => {
  void handleRequest(req, res);
});

server.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
