import { createWriteStream } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { resolve } from "node:path";
import {
  EventToBinaryTransformStream,
  ResolveToEventReadableStream,
} from "@simple-api-stream/tar";

const outputPath = resolve(process.argv[2] ?? "sample.tar.gz");
const generatedSize = 8 * 1024 * 1024;
const chunkSize = 64 * 1024;

function createGeneratedBody(): ReadableStream<Uint8Array<ArrayBuffer>> {
  let offset = 0;

  return new ReadableStream<Uint8Array<ArrayBuffer>>({
    pull(controller) {
      const size = Math.min(chunkSize, generatedSize - offset);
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
}

const tarBytes = new ResolveToEventReadableStream((resolver) => {
  resolver.startDocument();
  resolver.directory("reports/");
  resolver.file("reports/summary.json", JSON.stringify({ generated: true, largeEntryBytes: generatedSize }));
  resolver.file("reports/generated.bin", createGeneratedBody(), { size: generatedSize });
  resolver.endDocument();
})
  .pipeThrough(new EventToBinaryTransformStream())
  .pipeThrough(new CompressionStream("gzip"));

await pipeline(Readable.fromWeb(tarBytes), createWriteStream(outputPath));
console.log(`Created ${outputPath} (8 MiB generated entry, gzip-compressed).`);
