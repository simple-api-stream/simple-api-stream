import { describe, expect, it } from "vitest";
import { TarPathError, createByteStream, normalizeTarPath, readAllBytes } from "./utils.js";

describe("utils (tar)", () => {
  it("normalizes safe POSIX and Windows-style relative paths", () => {
    expect(normalizeTarPath("./dir/sub/../file.txt")).toBe("dir/file.txt");
    expect(normalizeTarPath("/leading/slash//file.txt")).toBe("leading/slash/file.txt");
    expect(normalizeTarPath("a\\b\\c.txt")).toBe("a/b/c.txt");
    expect(normalizeTarPath("./")).toBe("");
  });

  it("rejects NUL bytes, drive prefixes, and root-escaping traversal", () => {
    expect(() => normalizeTarPath("a\0b")).toThrow(TarPathError);
    expect(() => normalizeTarPath("../secret")).toThrow(TarPathError);
    expect(() => normalizeTarPath("a/../../secret")).toThrow(TarPathError);
    expect(() => normalizeTarPath("C:/Windows/win.ini")).toThrow(TarPathError);
  });

  it("round-trips bytes through createByteStream and readAllBytes", async () => {
    const empty = await readAllBytes(createByteStream(new Uint8Array(0)));
    expect(empty.byteLength).toBe(0);

    const data = new Uint8Array([1, 2, 3, 4]);
    const read = await readAllBytes(createByteStream(data));
    expect([...read]).toEqual([1, 2, 3, 4]);
  });
});
