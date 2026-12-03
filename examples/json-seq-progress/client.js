// @ts-check
import { parseResponse } from "@simple-api-stream/json";
/** @import { JobEvent } from "./types.d.ts" */

const startBtn = /** @type {HTMLButtonElement} */ (document.getElementById("startBtn"));
const cancelBtn = /** @type {HTMLButtonElement} */ (document.getElementById("cancelBtn"));
const bar = /** @type {HTMLProgressElement} */ (document.getElementById("bar"));
const percent = /** @type {HTMLSpanElement} */ (document.getElementById("percent"));
const status = /** @type {HTMLDivElement} */ (document.getElementById("status"));
const log = /** @type {HTMLPreElement} */ (document.getElementById("log"));

/** @type {AbortController | null} */
let abortController = null;

/**
 * @param {JobEvent} obj
 */
function appendLog(obj) {
  const line = `[${new Date().toLocaleTimeString()}] ${JSON.stringify(obj)}\n`;
  log.textContent += line;
}

async function runJob() {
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
    const events = /** @type {ReadableStream<JobEvent>} */ (parseResponse(response));
    for await (const event of events) {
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
