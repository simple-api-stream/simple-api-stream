export type JobEvent =
  | { type: "progress", step: number, total: number, percent: number, message: string }
  | { type: "done", elapsedMs: number, processedItems: number };
