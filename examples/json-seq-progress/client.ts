import { parseResponse } from "@simple-api-stream/json";
import type { JobEvent } from "./types.ts";

const startBtn = document.getElementById("startBtn") as HTMLButtonElement;
const cancelBtn = document.getElementById("cancelBtn") as HTMLButtonElement;
const bar = document.getElementById("bar") as HTMLProgressElement;
const percent = document.getElementById("percent") as HTMLSpanElement;
const status = document.getElementById("status") as HTMLDivElement;
const log = document.getElementById("log") as HTMLPreElement;

let abortController: AbortController | null = null;

function appendLog(obj: JobEvent): void {
  const line = `[${new Date().toLocaleTimeString()}] ${JSON.stringify(obj)}\n`;
  log.textContent += line;
}

async function runJob(): Promise<void> {
  abortController = new AbortController();
  startBtn.disabled = true;
  cancelBtn.disabled = false;
  bar.value = 0;
  percent.textContent = "0%";
  status.textContent = "接続中...";
  log.textContent = "";

  try {
    const response = await fetch("/api/job", {
      method: "POST",
      signal: abortController.signal,
    });

    // Content-Type: application/json-seq を自動判定して 1 オブジェクトずつストリーム返却
    for await (const event of parseResponse<JobEvent>(response)) {
      appendLog(event);

      if (event.type === "progress") {
        bar.value = event.percent;
        percent.textContent = `${event.percent}%`;
        status.textContent = `(${event.step}/${event.total}) ${event.message}`;
      }
      else if (event.type === "done") {
        bar.value = 100;
        percent.textContent = "100%";
        status.textContent = `完了！ ${event.processedItems} 件処理 (${event.elapsedMs}ms)`;
      }
    }
  }
  catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      status.textContent = "キャンセルしました";
    }
    else {
      status.textContent = `エラー: ${err instanceof Error ? err.message : String(err)}`;
    }
  }
  finally {
    abortController = null;
    startBtn.disabled = false;
    cancelBtn.disabled = true;
  }
}

startBtn.addEventListener("click", () => {
  void runJob();
});

cancelBtn.addEventListener("click", () => {
  abortController?.abort();
});
