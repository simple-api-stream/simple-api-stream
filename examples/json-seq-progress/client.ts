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
  status.textContent = "Connecting...";
  log.textContent = "";

  try {
    const response = await fetch("/api/job", {
      method: "POST",
      signal: abortController.signal,
    });

    // Auto-detects Content-Type: application/json-seq and yields each parsed object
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
        status.textContent = `Done! Processed ${event.processedItems} items (${event.elapsedMs}ms)`;
      }
    }
  }
  catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      status.textContent = "Cancelled";
    }
    else {
      status.textContent = `Error: ${err instanceof Error ? err.message : String(err)}`;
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
