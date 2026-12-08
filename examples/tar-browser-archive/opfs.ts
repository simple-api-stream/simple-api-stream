import {
  EventToBinaryTransformStream,
  ObjectToEventTransformStream,
  normalizeTarPath,
  parseResponse,
  type TarEntryInput,
} from "@simple-api-stream/tar";

const WORKSPACE_DIR_NAME = "tar-browser-archive-workspace";
const EXPORT_STAGING_DIR_NAME = "tar-browser-archive-exports";
const GENERATED_CHUNK_SIZE = 64 * 1024;

export type WorkspaceEntry = {
  path: string
  kind: "file" | "directory"
  size: number
  lastModified: number
};

export type ExtractArchiveResult = {
  filesExtracted: number
  directoriesCreated: number
  skippedEntries: number
  totalBytes: number
};

export type ByteProgress = {
  loaded: number
  total: number
  path?: string
};

function createByteCounterTransform(
  onDelta: (deltaBytes: number) => void,
): TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>> {
  return new TransformStream({
    transform(chunk, controller) {
      onDelta(chunk.byteLength);
      controller.enqueue(chunk);
    },
  });
}

type WalkedEntry =
  | { path: string, kind: "directory" }
  | { path: string, kind: "file", handle: FileSystemFileHandle };

type DirectoryEntriesIterable = FileSystemDirectoryHandle & {
  entries(): AsyncIterableIterator<[string, FileSystemHandle]>
};

type MovableFileHandle = FileSystemFileHandle & {
  move?: (destination: FileSystemDirectoryHandle, newName: string) => Promise<void>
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

async function ensureDirectory(
  workspaceDir: FileSystemDirectoryHandle,
  relativePath: string,
): Promise<FileSystemDirectoryHandle> {
  const segments = normalizeRelativePath(relativePath);
  let currentDir = workspaceDir;

  for (const segment of segments) {
    currentDir = await currentDir.getDirectoryHandle(segment, { create: true });
  }

  return currentDir;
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
  onProgress?: (progress: ByteProgress) => void,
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
      onProgress?.({ loaded: offset, total: totalBytes, path: relativePath });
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
 * @param onChunk Optional callback invoked with each chunk's byte length as it streams.
 */
export async function copyLocalFileToWorkspace(
  workspaceDir: FileSystemDirectoryHandle,
  relativePath: string,
  file: File,
  onChunk?: (deltaBytes: number) => void,
): Promise<void> {
  const handle = await getOrCreateFileHandle(workspaceDir, relativePath);
  const writable = await handle.createWritable();
  const stream = onChunk
    ? file.stream().pipeThrough(createByteCounterTransform(onChunk))
    : file.stream();
  await stream.pipeTo(writable);
}

/**
 * Extracts a `.tar` or `.tar.gz` archive directly into the OPFS workspace using
 * `@simple-api-stream/tar`'s `parseResponse()` (auto-detecting gzip via magic bytes)
 * and `normalizeTarPath()` to guard against path traversal.
 *
 * @param workspaceDir Root OPFS staging directory.
 * @param archiveFile Local `.tar`, `.tar.gz`, or `.tgz` file to unpack.
 * @param onProgress Optional callback invoked with compressed bytes read vs. `archiveFile.size`.
 */
export async function extractTarArchiveToWorkspace(
  workspaceDir: FileSystemDirectoryHandle,
  archiveFile: File,
  onProgress?: (progress: ByteProgress) => void,
): Promise<ExtractArchiveResult> {
  let filesExtracted = 0;
  let directoriesCreated = 0;
  let skippedEntries = 0;
  let totalBytes = 0;
  let readBytes = 0;
  let currentPath: string | undefined;

  const countedBody = archiveFile.stream().pipeThrough(
    createByteCounterTransform((delta) => {
      readBytes += delta;
      onProgress?.({ loaded: readBytes, total: archiveFile.size, path: currentPath });
    }),
  );

  const entries = parseResponse(
    {
      headers: new Headers({ "content-type": "application/octet-stream" }),
      body: countedBody,
    },
    { gzip: "auto" },
  );

  for await (const entry of entries) {
    try {
      const safePath = normalizeTarPath(entry.header.name);
      if (safePath.length === 0) {
        skippedEntries++;
        continue;
      }

      currentPath = safePath;
      onProgress?.({ loaded: readBytes, total: archiveFile.size, path: safePath });

      if (entry.header.type === "directory") {
        await ensureDirectory(workspaceDir, safePath);
        directoriesCreated++;
        continue;
      }

      if (entry.header.type === "file") {
        const handle = await getOrCreateFileHandle(workspaceDir, safePath);
        const writable = await handle.createWritable();
        await entry.body.pipeTo(writable);
        filesExtracted++;
        totalBytes += entry.header.size;
        continue;
      }

      skippedEntries++;
    }
    finally {
      await entry[Symbol.asyncDispose]();
    }
  }

  onProgress?.({ loaded: archiveFile.size, total: archiveFile.size, path: currentPath });

  return {
    filesExtracted,
    directoriesCreated,
    skippedEntries,
    totalBytes,
  };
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

async function getParentDirectoryHandle(
  workspaceDir: FileSystemDirectoryHandle,
  segments: string[],
  create: boolean,
): Promise<{ parentDir: FileSystemDirectoryHandle, name: string }> {
  const parentSegments = segments.slice(0, -1);
  const name = segments[segments.length - 1];
  let parentDir = workspaceDir;

  for (const segment of parentSegments) {
    parentDir = await parentDir.getDirectoryHandle(segment, { create });
  }

  return { parentDir, name };
}

async function copyDirectoryContents(
  sourceDir: FileSystemDirectoryHandle,
  destDir: FileSystemDirectoryHandle,
): Promise<void> {
  const iterableDir = sourceDir as DirectoryEntriesIterable;
  for await (const [name, handle] of iterableDir.entries()) {
    if (handle.kind === "directory") {
      const nextDest = await destDir.getDirectoryHandle(name, { create: true });
      await copyDirectoryContents(handle, nextDest);
    }
    else {
      const file = await handle.getFile();
      const destFile = await destDir.getFileHandle(name, { create: true });
      const writable = await destFile.createWritable();
      await file.stream().pipeTo(writable);
    }
  }
}

/**
 * Deletes a file or directory (recursively) from the OPFS workspace.
 *
 * @param workspaceDir Root OPFS staging directory.
 * @param relativePath Relative path of the file or directory to delete.
 */
export async function deleteWorkspaceEntry(
  workspaceDir: FileSystemDirectoryHandle,
  relativePath: string,
): Promise<void> {
  const segments = normalizeRelativePath(relativePath);
  const { parentDir, name } = await getParentDirectoryHandle(workspaceDir, segments, false);
  await parentDir.removeEntry(name, { recursive: true });
}

/**
 * Renames or moves a file or directory within the OPFS workspace.
 *
 * Uses `FileSystemFileHandle.move()` when available for files, falling back to
 * streaming copy + recursive remove for cross-browser and directory support.
 *
 * @param workspaceDir Root OPFS staging directory.
 * @param oldRelativePath Current relative path.
 * @param newRelativePath Target relative path.
 * @param kind Whether the entry is a `"file"` or `"directory"`.
 */
export async function renameWorkspaceEntry(
  workspaceDir: FileSystemDirectoryHandle,
  oldRelativePath: string,
  newRelativePath: string,
  kind: "file" | "directory",
): Promise<string> {
  const oldSegments = normalizeRelativePath(oldRelativePath);
  const newSegments = normalizeRelativePath(newRelativePath);
  const oldPath = oldSegments.join("/");
  const newPath = newSegments.join("/");

  if (oldPath === newPath) {
    return kind === "directory" ? `${newPath}/` : newPath;
  }

  if (kind === "directory" && newPath.startsWith(`${oldPath}/`)) {
    throw new Error(`Cannot move directory "${oldPath}/" into itself ("${newPath}/").`);
  }

  const { parentDir: oldParent, name: oldName } = await getParentDirectoryHandle(workspaceDir, oldSegments, false);
  const { parentDir: newParent, name: newName } = await getParentDirectoryHandle(workspaceDir, newSegments, true);

  if (kind === "file") {
    const sourceHandle = await oldParent.getFileHandle(oldName) as MovableFileHandle;
    if (typeof sourceHandle.move === "function") {
      await sourceHandle.move(newParent, newName);
    }
    else {
      const file = await sourceHandle.getFile();
      const destHandle = await newParent.getFileHandle(newName, { create: true });
      const writable = await destHandle.createWritable();
      await file.stream().pipeTo(writable);
      await oldParent.removeEntry(oldName);
    }
    return newPath;
  }

  const sourceDir = await oldParent.getDirectoryHandle(oldName);
  const destDir = await newParent.getDirectoryHandle(newName, { create: true });
  await copyDirectoryContents(sourceDir, destDir);
  await oldParent.removeEntry(oldName, { recursive: true });
  return `${newPath}/`;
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
 * Removes any leftover export staging files from previous sessions.
 *
 * Staged export files must outlive the page's `<a download>` navigation because
 * the browser lazily reads the underlying OPFS file while the download runs,
 * so they are only cleaned up on the next page load instead of right after the
 * download starts.
 *
 * @returns `true` when a leftover staging directory was found and removed.
 */
export async function cleanupExportStaging(): Promise<boolean> {
  const root = await navigator.storage.getDirectory();
  try {
    await root.removeEntry(EXPORT_STAGING_DIR_NAME, { recursive: true });
    return true;
  }
  catch (err) {
    if (err instanceof DOMException && err.name === "NotFoundError") {
      return false;
    }
    throw err;
  }
}

/**
 * Streams generated bytes into a disk-backed OPFS staging file and returns a
 * `File` reference to it.
 *
 * The returned `File` is a lazy reference to the on-disk data, so creating an
 * object URL for it and clicking an `<a download>` link streams the archive
 * from disk without buffering it in memory (unlike a `Blob` assembled from
 * in-memory chunks). The staging file lives outside the workspace directory
 * and is removed by {@link cleanupExportStaging} on the next page load.
 *
 * @param stream Byte stream to persist (e.g. the `.tar.gz` output stream).
 * @param filename Suggested file name; a unique prefix is added per export.
 */
export async function stageExportFile(
  stream: ReadableStream<Uint8Array<ArrayBuffer>>,
  filename: string,
): Promise<File> {
  const root = await navigator.storage.getDirectory();
  const stagingDir = await root.getDirectoryHandle(EXPORT_STAGING_DIR_NAME, { create: true });
  const handle = await stagingDir.getFileHandle(`${crypto.randomUUID()}-${filename}`, { create: true });
  const writable = await handle.createWritable();
  await stream.pipeTo(writable);
  return handle.getFile();
}

/**
 * Creates a pull-driven `.tar.gz` byte stream directly from the OPFS workspace.
 *
 * Each OPFS file is opened and streamed lazily only when downstream pulls,
 * keeping memory usage constant even for large multi-file archives.
 *
 * @param workspaceDir Root OPFS staging directory to pack.
 * @param onProgress Optional callback invoked with uncompressed bytes read vs. total bytes.
 */
export async function createTarGzStreamFromWorkspace(
  workspaceDir: FileSystemDirectoryHandle,
  onProgress?: (progress: ByteProgress) => void,
): Promise<ReadableStream<Uint8Array<ArrayBuffer>>> {
  const walked = await walkDirectory(workspaceDir);
  if (walked.length === 0) {
    throw new Error("The OPFS workspace is empty. Add or seed files before exporting.");
  }

  let totalBytes = 0;
  for (const item of walked) {
    if (item.kind === "file") {
      const file = await item.handle.getFile();
      totalBytes += file.size;
    }
  }

  let index = 0;
  let processedBytes = 0;

  const entryStream = new ReadableStream<TarEntryInput>({
    async pull(controller) {
      const next = walked[index++];
      if (!next) {
        onProgress?.({ loaded: totalBytes, total: totalBytes });
        controller.close();
        return;
      }

      onProgress?.({ loaded: processedBytes, total: totalBytes, path: next.path });

      if (next.kind === "directory") {
        controller.enqueue({
          name: `${next.path}/`,
          type: "directory",
          mtime: new Date(),
        });
        return;
      }

      const file = await next.handle.getFile();
      const body = file.stream().pipeThrough(
        createByteCounterTransform((delta) => {
          processedBytes += delta;
          onProgress?.({ loaded: processedBytes, total: totalBytes, path: next.path });
        }),
      );

      controller.enqueue({
        name: next.path,
        type: "file",
        body,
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
