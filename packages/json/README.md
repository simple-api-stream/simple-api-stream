# @simple-api-stream/json

Streaming JSON (SAJ = Simple API for JSON) parser and serializer built on the [Web Streams API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Streams_API).

## Installation

```bash
npm install @simple-api-stream/json
```

Requires Node.js **>= 24** or any runtime supporting Web Streams and async iteration of `ReadableStream`.

## Features

| Export | Type | Input | Output |
|--------|------|-------|--------|
| [`TextToEventTransformStream`](./src/TextToEventTransformStream.ts) | `TransformStream` | JSON text (`string` chunks) | [`StreamEvent`](./src/event-interface/SAJEventInterface.ts) objects |
| [`TextToEventWritableStream`](./src/TextToEventWritableStream.ts) | `WritableStream` | JSON text (`string` chunks) | Calls an [`EventHandler`](./src/interface/SAJHandler.ts) |
| [`EventToObjectTransformStream<T>`](./src/EventToObjectTransformStream.ts) | `TransformStream` | JSON stream events | JavaScript values of type `T` |
| [`ObjectToEventTransformStream<T>`](./src/ObjectToEventTransformStream.ts) | `TransformStream` | JavaScript values (incl. `toJSON()`, iterables, async iterables) | JSON stream events |
| [`EventToTextTransformStream`](./src/EventToTextTransformStream.ts) | `TransformStream` | JSON stream events | JSON text |
| [`ResolveToEventReadableStream`](./src/ResolveToEventReadableStream.ts) | `ReadableStream` | Method calls ([`EventResolver`](./src/interface/SAJResolver.ts)) | JSON stream events |
| [`parseResponse<T>`](./src/parseResponse.ts) | Helper function | Fetch `Response` | `ReadableStream<T>` (auto-detects NDJSON / JSONL / `json-seq`) |

## Usage

```ts
import { parseResponse } from "@simple-api-stream/json";

const response = await fetch("https://example.com/data.json");
for await (const obj of parseResponse<MyType>(response)) {
  console.log("Parsed object:", obj);
}
```

Or compose the underlying Web Streams directly:

```ts
import {
  TextToEventTransformStream,
  EventToObjectTransformStream,
} from "@simple-api-stream/json";

const response = await fetch("https://example.com/data.json");

const objects = response.body!
  .pipeThrough(new TextDecoderStream())
  .pipeThrough(new TextToEventTransformStream())
  .pipeThrough(new EventToObjectTransformStream<MyType>());

for await (const obj of objects) {
  console.log("Parsed object:", obj);
}
```

## SAJ Events

| `name` | Extra fields |
|--------|--------------|
| `startDocument` | `kind: "json"` |
| `endDocument` | – |
| `error` | `error: unknown` (emitted when `multiple: "json-seq"` and `errorToEvent: true`) |
| `startMap` / `endMap` | – |
| `startArray` / `endArray` | – |
| `key` | `key: string` |
| `value` | `type: "string" \| "number" \| "boolean" \| "null"`, `value` |
| `comment` | `comment: string`, `style?: "line" \| "block"` (emitted when `allowComments: true`) |

For full options, error classes, and usage examples, see the [root README](../../README.md).

## See Also

- [RFC 8259 — The JavaScript Object Notation (JSON) Data Interchange Format](https://datatracker.ietf.org/doc/html/rfc8259)
- [RFC 7464 — JavaScript Object Notation (JSON) Text Sequences (`application/json-seq`)](https://datatracker.ietf.org/doc/html/rfc7464)
- [RFC 8142 — GeoJSON Text Sequences (`application/geo+json-seq`)](https://datatracker.ietf.org/doc/html/rfc8142)
- [JSON Lines](https://jsonlines.org/) / [NDJSON Specification](https://github.com/ndjson/ndjson-spec)
- [WHATWG Streams Standard](https://streams.spec.whatwg.org/)

## License

[MIT](./LICENSE)
