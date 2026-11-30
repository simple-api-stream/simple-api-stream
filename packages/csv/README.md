# @simple-api-stream/csv

Streaming CSV (SAC = Simple API for CSV) parser, row object converters, serializer, and optional JSON (SAJ) bridge built on the [Web Streams API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Streams_API).

## Installation

```bash
npm install @simple-api-stream/csv
```

Requires Node.js **>= 24** or any runtime supporting Web Streams and async iteration of `ReadableStream`.

## Features

| Export | Type | Input | Output |
|--------|------|-------|--------|
| [`TextToEventTransformStream`](./src/TextToEventTransformStream.ts) | `TransformStream` | CSV text (`string` chunks) | [`SACEventInterface`](./src/event-interface/SACEventInterface.ts) objects |
| [`TextToEventWritableStream`](./src/TextToEventWritableStream.ts) | `WritableStream` | CSV text (`string` chunks) | Calls a [`SACHandler`](./src/interface/SACHandler.ts) |
| [`EventToObjectTransformStream<T>`](./src/EventToObjectTransformStream.ts) | `TransformStream` | SAC events | JavaScript row objects / values of type `T` |
| [`ObjectToEventTransformStream<T>`](./src/ObjectToEventTransformStream.ts) | `TransformStream` | JavaScript row objects / iterables | SAC events |
| [`EventToTextTransformStream`](./src/EventToTextTransformStream.ts) | `TransformStream` | SAC events | CSV text |
| [`ResolveToEventReadableStream`](./src/ResolveToEventReadableStream.ts) | `ReadableStream` | Method calls ([`SACResolver`](./src/interface/SACResolver.ts)) | SAC events |
| [`parseResponse<T>`](./src/parseResponse.ts) | Helper function | Fetch `Response` | `ReadableStream<T>` (auto-sets `delimiter: "\t"` for TSV) |
| [`CSVEventToJSONEventTransformStream`](./src/json/CSVEventToJSONEventTransformStream.ts) (`@simple-api-stream/csv/json`) | `TransformStream` | SAC events | SAJ events (O(1) streaming JSON array / NDJSON) |
| [`JSONEventToCSVEventTransformStream`](./src/json/JSONEventToCSVEventTransformStream.ts) (`@simple-api-stream/csv/json`) | `TransformStream` | SAJ events (JSON array of rows / NDJSON) | SAC events |

## Usage

```ts
import { parseResponse } from "@simple-api-stream/csv";

const response = await fetch("https://example.com/data.csv");
for await (const row of parseResponse(response, { parser: { header: true } })) {
  console.log("Parsed row:", row);
}
```

Or compose the underlying Web Streams directly:

```ts
import { TextToEventTransformStream } from "@simple-api-stream/csv";

const events = csvTextStream.pipeThrough(new TextToEventTransformStream({ header: true }));

for await (const event of events) {
  if (event.name === "column")
    console.log(event.index, event.header, event.value);
}
```

### Converting CSV to JSON (`@simple-api-stream/csv/json`)

```ts
import { TextToEventTransformStream } from "@simple-api-stream/csv";
import { CSVEventToJSONEventTransformStream } from "@simple-api-stream/csv/json";
import { EventToTextTransformStream } from "@simple-api-stream/json";

const jsonText = csvTextStream
  .pipeThrough(new TextToEventTransformStream({ header: true }))
  .pipeThrough(new CSVEventToJSONEventTransformStream())
  .pipeThrough(new EventToTextTransformStream({ indent: 2 }));
```

## SAC Events

| `name` | Extra fields |
|--------|--------------|
| `startDocument` | `kind: "csv"` |
| `endDocument` | – |
| `startHeaderRow` / `endHeaderRow` | – |
| `startRecordRow` / `endRecordRow` | – |
| `column` | `value: string`, `index?: number`, `header?: string`, `quoted?: boolean` |

For full options, error classes, and usage examples, see the [root README](../../README.md).

## See Also

- [RFC 4180 — Common Format and MIME Type for Comma-Separated Values (CSV) Files](https://datatracker.ietf.org/doc/html/rfc4180)
- [IANA `text/tab-separated-values` Media Type](https://www.iana.org/assignments/media-types/text/tab-separated-values)
- [WHATWG Streams Standard](https://streams.spec.whatwg.org/)

## License

[MIT](./LICENSE)
