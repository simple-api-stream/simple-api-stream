import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { resolve } from "node:path";
import { normalizeTarPath, parseResponse } from "@simple-api-stream/tar";

const archivePath = process.argv[2];

if (!archivePath) {
  console.error("Usage: npm start -- <archive.tar|archive.tar.gz|archive.tgz>");
  process.exitCode = 1;
}
else {
  const fileStream = createReadStream(resolve(archivePath));
  const responseLike = {
    headers: new Headers({ "content-type": "application/octet-stream" }),
    body: Readable.toWeb(fileStream) as ReadableStream<Uint8Array<ArrayBuffer>>,
  };

  try {
    for await (await using entry of parseResponse(responseLike)) {
      const path = normalizeTarPath(entry.header.name);
      let bytesRead = 0;

      for await (const chunk of entry.body) {
        bytesRead += chunk.byteLength;
      }

      console.log(`${entry.header.type.padEnd(16)} ${bytesRead.toString().padStart(10)} B  ${path}`);
    }
  }
  catch (error) {
    fileStream.destroy();
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
