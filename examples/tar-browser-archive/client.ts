import {
  cleanupExportStaging,
  clearWorkspace,
  copyLocalFileToWorkspace,
  createTarGzStreamFromWorkspace,
  deleteWorkspaceEntry,
  extractTarArchiveToWorkspace,
  getWorkspaceDir,
  listWorkspaceEntries,
  renameWorkspaceEntry,
  stageExportFile,
  writeGeneratedBinaryFile,
  writeTextFile,
  type ByteProgress,
  type WorkspaceEntry,
} from "./opfs.ts";

type SaveFilePickerOptions = {
  suggestedName?: string
  types?: Array<{
    description?: string
    accept: Record<string, string[]>
  }>
};

type WindowWithSavePicker = Window & {
  showSaveFilePicker?: (options?: SaveFilePickerOptions) => Promise<FileSystemFileHandle>
};

const ARCHIVE_FILENAME = "opfs-workspace.tar.gz";

const seedBtn = document.getElementById("seedBtn") as HTMLButtonElement;
const clearBtn = document.getElementById("clearBtn") as HTMLButtonElement;
const addForm = document.getElementById("addForm") as HTMLFormElement;
const filePathInput = document.getElementById("filePath") as HTMLInputElement;
const fileContentInput = document.getElementById("fileContent") as HTMLTextAreaElement;
const localFilesInput = document.getElementById("localFiles") as HTMLInputElement;
const extractArchiveInput = document.getElementById("extractArchive") as HTMLInputElement;
const savePickerBtn = document.getElementById("savePickerBtn") as HTMLButtonElement;
const swDownloadBtn = document.getElementById("swDownloadBtn") as HTMLButtonElement;
const opfsDownloadBtn = document.getElementById("opfsDownloadBtn") as HTMLButtonElement;
const capabilitiesEl = document.getElementById("capabilities") as HTMLDivElement;
const fileTableBody = document.getElementById("fileTableBody") as HTMLTableSectionElement;
const summaryEl = document.getElementById("summary") as HTMLDivElement;
const statusEl = document.getElementById("status") as HTMLDivElement;
const progressBar = document.getElementById("progressBar") as HTMLProgressElement;
const progressLabel = document.getElementById("progressLabel") as HTMLSpanElement;
const logEl = document.getElementById("log") as HTMLPreElement;

const savePickerWindow = window as WindowWithSavePicker;
const hasOpfs = typeof navigator.storage?.getDirectory === "function";
const hasSavePicker = typeof savePickerWindow.showSaveFilePicker === "function";
const hasServiceWorker = "serviceWorker" in navigator;

let workspaceDir: FileSystemDirectoryHandle | null = null;
let swReady = false;
let swStatus = hasServiceWorker ? "initializing..." : "unsupported";
let busy = false;
let currentEntries: WorkspaceEntry[] = [];

function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KiB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

function appendLog(message: string): void {
  const time = new Date().toLocaleTimeString();
  logEl.textContent += `[${time}] ${message}\n`;
  logEl.scrollTop = logEl.scrollHeight;
}

function setStatus(message: string): void {
  statusEl.textContent = message;
}

function resetProgress(): void {
  progressBar.max = 100;
  progressBar.value = 0;
  progressLabel.textContent = "0%";
}

function updateProgress(verb: string, progress: ByteProgress): void {
  const clampedLoaded = Math.min(progress.loaded, progress.total);
  const ratio = progress.total > 0 ? clampedLoaded / progress.total : 1;
  const percent = Math.round(ratio * 100);

  progressBar.max = progress.total > 0 ? progress.total : 1;
  progressBar.value = progress.total > 0 ? clampedLoaded : 1;
  progressLabel.textContent = `${percent}% (${formatBytes(clampedLoaded)} / ${formatBytes(progress.total)})`;

  if (progress.path) {
    setStatus(`${verb}: ${progress.path}`);
  }
}

function updateControls(): void {
  const hasEntries = currentEntries.length > 0;

  seedBtn.disabled = busy || !hasOpfs;
  clearBtn.disabled = busy || !hasOpfs || !hasEntries;
  localFilesInput.disabled = busy || !hasOpfs;
  extractArchiveInput.disabled = busy || !hasOpfs;
  savePickerBtn.disabled = busy || !hasOpfs || !hasSavePicker || !hasEntries;
  swDownloadBtn.disabled = busy || !hasOpfs || !swReady || !hasEntries;
  opfsDownloadBtn.disabled = busy || !hasOpfs || !hasEntries;

  for (const button of fileTableBody.querySelectorAll<HTMLButtonElement>("button")) {
    button.disabled = busy || !hasOpfs;
  }
}

function updateCapabilities(): void {
  const items = [
    `OPFS: ${hasOpfs ? "supported" : "unsupported"}`,
    `showSaveFilePicker(): ${hasSavePicker ? "supported" : "unsupported"}`,
    `Service Worker: ${swStatus}`,
  ];
  capabilitiesEl.textContent = items.join("  |  ");
}

function renderEntries(entries: WorkspaceEntry[]): void {
  currentEntries = entries;
  fileTableBody.replaceChildren();

  if (entries.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 4;
    cell.textContent = "Workspace is empty. Click \"Seed Sample Files\" or add files above.";
    cell.className = "empty-cell";
    row.appendChild(cell);
    fileTableBody.appendChild(row);
    summaryEl.textContent = "0 files staged (0 B)";
    updateControls();
    return;
  }

  let fileCount = 0;
  let dirCount = 0;
  let totalBytes = 0;

  for (const entry of entries) {
    const row = document.createElement("tr");

    const pathCell = document.createElement("td");
    pathCell.textContent = entry.path;
    pathCell.className = "mono";

    const kindCell = document.createElement("td");
    kindCell.textContent = entry.kind;

    const sizeCell = document.createElement("td");
    sizeCell.className = "num";
    sizeCell.textContent = entry.kind === "directory" ? "—" : formatBytes(entry.size);

    const actionsCell = document.createElement("td");
    actionsCell.className = "actions";

    const renameBtn = document.createElement("button");
    renameBtn.type = "button";
    renameBtn.className = "row-btn";
    renameBtn.textContent = "Rename";
    renameBtn.addEventListener("click", () => {
      const currentPath = entry.path.replace(/\/+$/, "");
      const nextPath = window.prompt(`New relative path for "${entry.path}":`, currentPath);
      if (nextPath === null || nextPath.trim().length === 0 || nextPath.trim() === currentPath) {
        return;
      }

      void runAction(`Renaming ${entry.path}...`, async () => {
        if (!workspaceDir) {
          return;
        }
        const renamedPath = await renameWorkspaceEntry(workspaceDir, currentPath, nextPath, entry.kind);
        await refreshWorkspace();
        setStatus(`Renamed "${entry.path}" -> "${renamedPath}"`);
        appendLog(`Renamed "${entry.path}" -> "${renamedPath}".`);
      });
    });

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "row-btn";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () => {
      void runAction(`Deleting ${entry.path}...`, async () => {
        if (!workspaceDir) {
          return;
        }
        await deleteWorkspaceEntry(workspaceDir, entry.path);
        await refreshWorkspace();
        setStatus(`Deleted "${entry.path}"`);
        appendLog(`Deleted "${entry.path}" from OPFS.`);
      });
    });

    actionsCell.append(renameBtn, deleteBtn);
    row.append(pathCell, kindCell, sizeCell, actionsCell);
    fileTableBody.appendChild(row);

    if (entry.kind === "file") {
      fileCount++;
      totalBytes += entry.size;
    }
    else {
      dirCount++;
    }
  }

  summaryEl.textContent = `${fileCount} file(s), ${dirCount} dir(s) staged (${formatBytes(totalBytes)} uncompressed)`;
  updateControls();
}

async function refreshWorkspace(): Promise<void> {
  if (!workspaceDir) {
    return;
  }
  const entries = await listWorkspaceEntries(workspaceDir);
  renderEntries(entries);
}

async function runAction(label: string, action: () => Promise<void>): Promise<void> {
  busy = true;
  updateControls();
  setStatus(label);

  try {
    await action();
  }
  catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      setStatus("Cancelled");
      appendLog("Operation cancelled by user.");
    }
    else {
      const message = err instanceof Error ? err.message : String(err);
      setStatus(`Error: ${message}`);
      appendLog(`Error: ${message}`);
    }
  }
  finally {
    busy = false;
    updateControls();
  }
}

async function registerServiceWorker(): Promise<void> {
  if (!hasServiceWorker) {
    return;
  }

  const swUrl = import.meta.env.DEV ? "/sw/sw.ts" : "/sw.js";
  const expectedScriptUrl = new URL(swUrl, window.location.origin).href;
  const existingController = navigator.serviceWorker.controller;
  if (existingController && existingController.scriptURL !== expectedScriptUrl) {
    swStatus = "skipped (other controller)";
    appendLog("Skipping Service Worker registration because another controller is already active (e.g. WebContainers).");
    updateCapabilities();
    updateControls();
    return;
  }

  try {
    await navigator.serviceWorker.register(swUrl, { scope: "/", type: "module" });
    await navigator.serviceWorker.ready;

    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) => {
        navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true });
      });
    }

    swReady = navigator.serviceWorker.controller !== null;
    swStatus = swReady ? "active" : "unavailable";
    updateCapabilities();
    updateControls();
    appendLog("Service Worker active and ready for streaming downloads.");
  }
  catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    swStatus = "unavailable";
    appendLog(`Service Worker registration failed: ${message}`);
    updateCapabilities();
    updateControls();
  }
}

async function exportWithSavePicker(): Promise<void> {
  if (!workspaceDir || !savePickerWindow.showSaveFilePicker) {
    return;
  }

  const fileHandle = await savePickerWindow.showSaveFilePicker({
    suggestedName: ARCHIVE_FILENAME,
    types: [
      {
        description: "Gzipped Tar Archive",
        accept: {
          "application/gzip": [".tar.gz", ".tgz"],
        },
      },
    ],
  });

  const writable = await fileHandle.createWritable();
  const startedAt = performance.now();

  const tarGzStream = await createTarGzStreamFromWorkspace(workspaceDir, (progress) => {
    updateProgress("Packing", progress);
  });

  await tarGzStream.pipeTo(writable);

  const elapsedMs = Math.round(performance.now() - startedAt);
  setStatus(`Saved ${fileHandle.name} via showSaveFilePicker() in ${elapsedMs} ms`);
  appendLog(`Saved "${fileHandle.name}" directly via showSaveFilePicker() (${elapsedMs} ms).`);
}

/**
 * Starts a browser download for an already-generated `.tar.gz` stream by
 * staging it as a disk-backed OPFS file and navigating an object URL for the
 * resulting `File` reference, keeping memory usage constant.
 *
 * The staging file must stay on disk while the browser lazily reads it during
 * the download, so it is cleaned up on the next page load (see
 * `cleanupExportStaging`), not immediately after the download starts.
 *
 * @param tarGzStream Compressed archive byte stream to download.
 */
async function downloadViaOpfsStaging(tarGzStream: ReadableStream<Uint8Array<ArrayBuffer>>): Promise<void> {
  const startedAt = performance.now();
  const stagedFile = await stageExportFile(tarGzStream, ARCHIVE_FILENAME);

  const url = URL.createObjectURL(stagedFile);
  const link = document.createElement("a");
  link.href = url;
  link.download = ARCHIVE_FILENAME;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);

  const elapsedMs = Math.round(performance.now() - startedAt);
  setStatus(`Started download of ${ARCHIVE_FILENAME} via OPFS staging (${formatBytes(stagedFile.size)}, staged in ${elapsedMs} ms)`);
  appendLog(
    `Staged "${ARCHIVE_FILENAME}" (${formatBytes(stagedFile.size)}) as a disk-backed OPFS file and started the download; `
    + "the staging file is removed on the next page load.",
  );
}

async function exportViaOpfsStaging(): Promise<void> {
  if (!workspaceDir) {
    return;
  }

  const tarGzStream = await createTarGzStreamFromWorkspace(workspaceDir, (progress) => {
    updateProgress("Staging", progress);
  });

  await downloadViaOpfsStaging(tarGzStream);
}

async function exportViaServiceWorker(): Promise<void> {
  if (!workspaceDir) {
    return;
  }

  const controller = navigator.serviceWorker.controller;
  if (!controller) {
    throw new Error("Service Worker is not controlling this page yet. Reload once and try again.");
  }

  const tarGzStream = await createTarGzStreamFromWorkspace(workspaceDir, (progress) => {
    updateProgress("Streaming", progress);
  });

  const id = crypto.randomUUID();
  const { port1, port2 } = new MessageChannel();

  const ackPromise = new Promise<void>((resolve) => {
    port1.addEventListener("message", () => {
      port1.close();
      resolve();
    }, { once: true });
    port1.start();
  });

  try {
    controller.postMessage(
      {
        type: "register-download",
        id,
        filename: ARCHIVE_FILENAME,
        stream: tarGzStream,
      },
      [tarGzStream, port2],
    );
  }
  catch (err) {
    port1.close();
    if (err instanceof DOMException && err.name === "DataCloneError") {
      appendLog("Transferable ReadableStream is not supported in this browser; falling back to an OPFS-staged download.");
      await downloadViaOpfsStaging(tarGzStream);
      return;
    }
    throw err;
  }

  await ackPromise;

  const link = document.createElement("a");
  link.href = `/__download/${encodeURIComponent(id)}`;
  link.click();

  setStatus(`Started streaming download of ${ARCHIVE_FILENAME} via Service Worker`);
  appendLog(`Transferred ReadableStream to Service Worker and triggered download for "${ARCHIVE_FILENAME}".`);
}

seedBtn.addEventListener("click", () => {
  void runAction("Seeding sample files into OPFS...", async () => {
    if (!workspaceDir) {
      return;
    }

    const generatedBytes = 4 * 1024 * 1024;
    await writeTextFile(
      workspaceDir,
      "README.md",
      "# OPFS Browser Archive Demo\n\nStaged in OPFS and packed on the fly with @simple-api-stream/tar + CompressionStream(\"gzip\").\n",
    );
    await writeTextFile(
      workspaceDir,
      "reports/manifest.json",
      `${JSON.stringify({ createdAt: new Date().toISOString(), generatedBytes }, null, 2)}\n`,
    );
    await writeGeneratedBinaryFile(workspaceDir, "reports/generated-4mb.bin", generatedBytes, (progress) => {
      updateProgress("Seeding", progress);
    });

    await refreshWorkspace();
    setStatus("Sample files staged in OPFS");
    appendLog("Seeded README.md, reports/manifest.json, and reports/generated-4mb.bin (4 MiB) in OPFS.");
  });
});

clearBtn.addEventListener("click", () => {
  void runAction("Clearing OPFS workspace...", async () => {
    workspaceDir = await clearWorkspace();
    await refreshWorkspace();
    setStatus("OPFS workspace cleared");
    appendLog("Cleared OPFS staging directory.");
  });
});

addForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const path = filePathInput.value.trim();
  const content = fileContentInput.value;

  if (!path) {
    return;
  }

  void runAction(`Writing ${path} to OPFS...`, async () => {
    if (!workspaceDir) {
      return;
    }

    await writeTextFile(workspaceDir, path, content);
    await refreshWorkspace();
    setStatus(`Staged ${path} in OPFS`);
    appendLog(`Wrote "${path}" (${content.length} chars) to OPFS.`);
  });
});

localFilesInput.addEventListener("change", () => {
  const files = Array.from(localFilesInput.files ?? []);
  localFilesInput.value = "";
  if (files.length === 0) {
    return;
  }

  void runAction(`Importing ${files.length} file(s) into OPFS...`, async () => {
    if (!workspaceDir) {
      return;
    }

    const totalImportBytes = files.reduce((sum, file) => sum + file.size, 0);
    let importedBytes = 0;
    resetProgress();

    for (const file of files) {
      const targetPath = file.webkitRelativePath || `uploads/${file.name}`;
      await copyLocalFileToWorkspace(workspaceDir, targetPath, file, (delta) => {
        importedBytes += delta;
        updateProgress("Importing", { loaded: importedBytes, total: totalImportBytes, path: targetPath });
      });
      appendLog(`Imported "${targetPath}" (${formatBytes(file.size)}) into OPFS.`);
    }

    await refreshWorkspace();
    setStatus(`Imported ${files.length} file(s) into OPFS`);
  });
});

extractArchiveInput.addEventListener("change", () => {
  const archiveFile = extractArchiveInput.files?.[0];
  extractArchiveInput.value = "";
  if (!archiveFile) {
    return;
  }

  void runAction(`Extracting ${archiveFile.name} into OPFS...`, async () => {
    if (!workspaceDir) {
      return;
    }

    const startedAt = performance.now();
    resetProgress();
    const result = await extractTarArchiveToWorkspace(workspaceDir, archiveFile, (progress) => {
      updateProgress("Extracting", progress);
    });

    await refreshWorkspace();
    const elapsedMs = Math.round(performance.now() - startedAt);
    const skippedNote = result.skippedEntries > 0 ? `, ${result.skippedEntries} skipped` : "";
    setStatus(
      `Extracted ${result.filesExtracted} file(s) (${formatBytes(result.totalBytes)}) from ${archiveFile.name} in ${elapsedMs} ms`,
    );
    appendLog(
      `Extracted "${archiveFile.name}" into OPFS: ${result.filesExtracted} file(s), ${result.directoriesCreated} dir(s)${skippedNote} (${formatBytes(result.totalBytes)}, ${elapsedMs} ms).`,
    );
  });
});

savePickerBtn.addEventListener("click", () => {
  void runAction("Opening save picker...", exportWithSavePicker);
});

swDownloadBtn.addEventListener("click", () => {
  void runAction("Preparing Service Worker download...", exportViaServiceWorker);
});

opfsDownloadBtn.addEventListener("click", () => {
  void runAction("Staging archive in OPFS...", exportViaOpfsStaging);
});

async function init(): Promise<void> {
  updateCapabilities();
  updateControls();

  if (!hasOpfs) {
    setStatus("OPFS (navigator.storage.getDirectory) is not supported in this browser.");
    return;
  }

  workspaceDir = await getWorkspaceDir();
  if (await cleanupExportStaging()) {
    appendLog("Removed leftover export staging files from a previous session.");
  }
  await refreshWorkspace();
  setStatus("Ready");
  appendLog("OPFS workspace initialized.");

  await registerServiceWorker();
}

void init();
