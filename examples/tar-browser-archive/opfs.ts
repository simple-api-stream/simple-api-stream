import {
  EventToBinaryTransformStream,
  ObjectToEventTransformStream,
  type TarEntryInput,
} from "@simple-api-stream/tar";

const WORKSPACE_DIR_NAME = "tar-browser-archive-workspace";
const GENERATED_CHUNK_SIZE = 64 * 1024;

export type WorkspaceEntry = {
  path: string
  kind: "file" | "directory"
  size: number
  lastModified: number
};

type WalkedEntry =
  | { path: string, kind: "directory" }
  | { path: string, kind: "file", handle: FileSystemFileHandle };

type DirectoryEntriesIterable = FileSystemDirectoryHandle & {
  entries(): AsyncIterableIterator<[string, FileSystemHandle]>
};

/**
 * Normalizes a user-supplied relative archive path and splits it into clean path segments.
 *
 * @param rawPath Path relative to the OPFS staging directory.
 */
export function normalizeRelativePath(rawPath: string): string[] {
  const segments = rawPath
    .replaceAll("\\", "/")
    .split("/")
    .map(segment => segment.trim())
    .filter(segment => segment.length > 0 && segment !== ".");

  if (segments.length === 0 || segments.some(segment => segment === "..")) {
    throw new Error(`Invalid relative path: "${rawPath}"`);
  }

  return segments;
}

/**
 * Returns (creating if needed) the dedicated OPFS staging directory for this demo.
 */
export async function getWorkspaceDir(): Promise<FileSystemDirectoryHandle> {
  const root = await navigator.storage.getDirectory();
  return root.getDirectoryHandle(WORKSPACE_DIR_NAME, { create: true });
}

/**
 * Removes all staged files in the OPFS workspace and recreates an empty directory.
 */
export async function clearWorkspace(): Promise<FileSystemDirectoryHandle> {
  const root = await navigator.storage.getDirectory();
  try {
    await root.removeEntry(WORKSPACE_DIR_NAME, { recursive: true });
  }
  catch (err) {
    if (!(err instanceof DOMException && err.name === "NotFoundError")) {
      throw err;
    }
  }
  return root.getDirectoryHandle(WORKSPACE_DIR_NAME, { create: true });
}

async function getOrCreateFileHandle(
  workspaceDir: FileSystemDirectoryHandle,
  relativePath: string,
): Promise<FileSystemFileHandle> {
  const segments = normalizeRelativePath(relativePath);
  const fileName = segments.pop()!;
  let currentDir = workspaceDir;

  for (const segment of segments) {
    currentDir = await currentDir.getDirectoryHandle(segment, { create: true });
  }

  return currentDir.getFileHandle(fileName, { create: true });
}

/**
 * Writes a UTF-8 text file into the OPFS workspace.
 *
 * @param workspaceDir Root OPFS staging directory.
 * @param relativePath Relative path inside the archive (e.g. `"docs/readme.txt"`).
 * @param text Text content to store.
 */
export async function writeTextFile(
  workspaceDir: FileSystemDirectoryHandle,
  relativePath: string,
  text: string,
): Promise<void> {
  const handle = await getOrCreateFileHandle(workspaceDir, relativePath);
  const writable = await handle.createWritable();
  try {
    await writable.write(text);
    await writable.close();
  }
  catch (err) {
    await writable.abort(err);
    throw err;
  }
}

/**
 * Streams a deterministic binary file directly into OPFS in 64 KiB chunks.
 *
 * @param workspaceDir Root OPFS staging directory.
 * @param relativePath Relative path inside the archive.
 * @param totalBytes Total byte size to generate.
 */
export async function writeGeneratedBinaryFile(
  workspaceDir: FileSystemDirectoryHandle,
  relativePath: string,
  totalBytes: number,
): Promise<void> {
  const handle = await getOrCreateFileHandle(workspaceDir, relativePath);
  const writable = await handle.createWritable();
  let offset = 0;

  const source = new ReadableStream<Uint8Array<ArrayBuffer>>({
    pull(controller) {
      const size = Math.min(GENERATED_CHUNK_SIZE, totalBytes - offset);
      if (size === 0) {
        controller.close();
        return;
      }

      const chunk = new Uint8Array(new ArrayBuffer(size));
      for (let i = 0; i < size; i++) {
        chunk[i] = (offset + i) % 251;
      }
      offset += size;
      controller.enqueue(chunk);
    },
  });

  await source.pipeTo(writable);
}

/**
 * Streams a local `File` selected by the user into the OPFS workspace.
 *
 * @param workspaceDir Root OPFS staging directory.
 * @param relativePath Relative path inside the archive.
 * @param file Local `File` to copy.
 */
export async function copyLocalFileToWorkspace(
  workspaceDir: FileSystemDirectoryHandle,
  relativePath: string,
  file: File,
): Promise<void> {
  const handle = await getOrCreateFileHandle(workspaceDir, relativePath);
  const writable = await handle.createWritable();
  await file.stream().pipeTo(writable);
}

async function walkDirectory(
  dir: FileSystemDirectoryHandle,
  prefix = "",
): Promise<WalkedEntry[]> {
  const iterableDir = dir as DirectoryEntriesIterable;
  const children: [string, FileSystemHandle][] = [];

  for await (const entry of iterableDir.entries()) {
    children.push(entry);
  }

  children.sort(([a], [b]) => a.localeCompare(b));

  const results: WalkedEntry[] = [];
  for (const [name, handle] of children) {
    const path = prefix ? `${prefix}/${name}` : name;
    if (handle.kind === "directory") {
      results.push({ path, kind: "directory" });
      const nested = await walkDirectory(handle as FileSystemDirectoryHandle, path);
      results.push(...nested);
    }
    else {
      results.push({ path, kind: "file", handle: handle as FileSystemFileHandle });
    }
  }

  return results;
}

/**
 * Lists all directories and files currently staged in the OPFS workspace.
 *
 * @param workspaceDir Root OPFS staging directory.
 */
export async function listWorkspaceEntries(
  workspaceDir: FileSystemDirectoryHandle,
): Promise<WorkspaceEntry[]> {
  const walked = await walkDirectory(workspaceDir);
  const entries: WorkspaceEntry[] = [];

  for (const item of walked) {
    if (item.kind === "directory") {
      entries.push({
        path: `${item.path}/`,
        kind: "directory",
        size: 0,
        lastModified: 0,
      });
    }
    else {
      const file = await item.handle.getFile();
      entries.push({
        path: item.path,
        kind: "file",
        size: file.size,
        lastModified: file.lastModified,
      });
    }
  }

  return entries;
}

/**
 * Creates a pull-driven `.tar.gz` byte stream directly from the OPFS workspace.
 *
 * Each OPFS file is opened and streamed lazily only when downstream pulls,
 * keeping memory usage constant even for large multi-file archives.
 *
 * @param workspaceDir Root OPFS staging directory to pack.
 * @param onEntry Optional callback invoked as each entry begins streaming.
 */
export async function createTarGzStreamFromWorkspace(
  workspaceDir: FileSystemDirectoryHandle,
  onEntry?: (path: string, index: number, total: number) => void,
): Promise<ReadableStream<Uint8Array<ArrayBuffer>>> {
  const walked = await walkDirectory(workspaceDir);
  if (walked.length === 0) {
    throw new Error("The OPFS workspace is empty. Add or seed files before exporting.");
  }

  let index = 0;

  const entryStream = new ReadableStream<TarEntryInput>({
    async pull(controller) {
      const next = walked[index++];
      if (!next) {
        controller.close();
        return;
      }

      onEntry?.(next.path, index, walked.length);

      if (next.kind === "directory") {
        controller.enqueue({
          name: `${next.path}/`,
          type: "directory",
          mtime: new Date(),
        });
        return;
      }

      const file = await next.handle.getFile();
      controller.enqueue({
        name: next.path,
        type: "file",
        body: file.stream(),
        size: file.size,
        mtime: new Date(file.lastModified),
      });
    },
  }, { highWaterMark: 1 });

  return entryStream
    .pipeThrough(new ObjectToEventTransformStream())
    .pipeThrough(new EventToBinaryTransformStream())
    .pipeThrough(new CompressionStream("gzip"));
}
