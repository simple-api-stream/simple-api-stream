import { describe, expect, it } from "vitest";
import {
  BinaryToEventTransformStream,
  EventToBinaryTransformStream,
  EventToObjectTransformStream,
  ObjectToEventTransformStream,
  TAR_DOCUMENT_KIND,
  TAR_ENTRY_EVENT_TYPE,
  normalizeTarPath,
  type TarEntryInput,
} from "./index.js";

const dec = new TextDecoder();

function streamFrom<T>(items: Iterable<T>): ReadableStream<T> {
  return new ReadableStream<T>({
    start(controller) {
      for (const item of items) {
        controller.enqueue(item);
      }
      controller.close();
    },
  });
}

describe("@simple-api-stream/tar round-trip", () => {
  it("round-trips entries through .tar.gz CompressionStream and DecompressionStream losslessly", async () => {
    expect(TAR_DOCUMENT_KIND).toBe("tar");
    expect(TAR_ENTRY_EVENT_TYPE).toBe("entry");

    const inputs: TarEntryInput[] = [
      { name: "pkg/", type: "directory", mode: 0o755 },
      { name: "pkg/package.json", body: "{\"name\":\"demo\"}" },
      { name: "pkg/ドキュメント/長い名前のファイル.txt", body: "日本語テキスト", mtime: new Date(1700000000250) },
      { name: "pkg/latest", type: "symlink", linkname: "package.json" },
    ];

    const roundTripped = await Array.fromAsync(
      streamFrom(inputs)
        .pipeThrough(new ObjectToEventTransformStream())
        .pipeThrough(new EventToBinaryTransformStream())
        .pipeThrough(new CompressionStream("gzip"))
        .pipeThrough(new DecompressionStream("gzip"))
        .pipeThrough(new BinaryToEventTransformStream())
        .pipeThrough(new EventToObjectTransformStream({ mode: "buffered" })),
    );

    expect(
      roundTripped.map(e => ({
        path: normalizeTarPath(e.header.name),
        type: e.header.type,
        linkname: e.header.linkname,
        text: dec.decode(e.data),
      })),
    ).toEqual([
      { path: "pkg", type: "directory", linkname: "", text: "" },
      { path: "pkg/package.json", type: "file", linkname: "", text: "{\"name\":\"demo\"}" },
      { path: "pkg/ドキュメント/長い名前のファイル.txt", type: "file", linkname: "", text: "日本語テキスト" },
      { path: "pkg/latest", type: "symlink", linkname: "package.json", text: "" },
    ]);
  });
});
