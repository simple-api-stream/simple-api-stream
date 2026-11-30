# @simple-api-stream/yaml

Streaming YAML 1.2 (SAY = Simple API for YAML) parser, object materializer, serializer, and optional JSON (SAJ) bridge built on the [Web Streams API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Streams_API).

## Installation

```bash
npm install @simple-api-stream/yaml
```

Requires Node.js **>= 24** or any runtime supporting Web Streams and async iteration of `ReadableStream`.

## Features

| Export | Type | Input | Output |
|--------|------|-------|--------|
| [`TextToEventTransformStream`](./src/TextToEventTransformStream.ts) | `TransformStream` | YAML text (`string` chunks) | [`SAYEventInterface`](./src/event-interface/SAYEventInterface.ts) objects |
| [`TextToEventWritableStream`](./src/TextToEventWritableStream.ts) | `WritableStream` | YAML text (`string` chunks) | Calls a [`SAYHandler`](./src/interface/SAYHandler.ts) |
| [`EventToObjectTransformStream<T>`](./src/EventToObjectTransformStream.ts) | `TransformStream` | SAY events | JavaScript values of type `T` |
| [`ObjectToEventTransformStream<T>`](./src/ObjectToEventTransformStream.ts) | `TransformStream` | JavaScript values | SAY events |
| [`EventToTextTransformStream`](./src/EventToTextTransformStream.ts) | `TransformStream` | SAY events | YAML text |
| [`ResolveToEventReadableStream`](./src/ResolveToEventReadableStream.ts) | `ReadableStream` | Method calls ([`SAYResolver`](./src/interface/SAYResolver.ts)) | SAY events |
| [`parseResponse<T>`](./src/parseResponse.ts) | Helper function | Fetch `Response` | `ReadableStream<T>` (reconstructed YAML values) |
| [`YAMLEventToJSONEventTransformStream`](./src/json/YAMLEventToJSONEventTransformStream.ts) (`@simple-api-stream/yaml/json`) | `TransformStream` | SAY events | SAJ events (`@simple-api-stream/json` optional peer) |
| [`JSONEventToYAMLEventTransformStream`](./src/json/JSONEventToYAMLEventTransformStream.ts) (`@simple-api-stream/yaml/json`) | `TransformStream` | SAJ events | SAY events (`@simple-api-stream/json` optional peer) |

## Usage

```ts
import { parseResponse } from "@simple-api-stream/yaml";

const response = await fetch("https://example.com/config.yaml");
for await (const doc of parseResponse(response)) {
  console.log("Parsed YAML:", doc);
}
```

Or compose the underlying Web Streams directly:

```ts
import {
  TextToEventTransformStream,
  EventToObjectTransformStream,
} from "@simple-api-stream/yaml";

const docs = yamlTextStream
  .pipeThrough(new TextToEventTransformStream())
  .pipeThrough(new EventToObjectTransformStream());

for await (const doc of docs) {
  console.log("Parsed YAML:", doc);
}
```

### Converting YAML to JSON (`@simple-api-stream/yaml/json`)

```ts
import { TextToEventTransformStream } from "@simple-api-stream/yaml";
import { YAMLEventToJSONEventTransformStream } from "@simple-api-stream/yaml/json";
import { EventToTextTransformStream } from "@simple-api-stream/json";

const jsonText = yamlTextStream
  .pipeThrough(new TextToEventTransformStream())
  .pipeThrough(new YAMLEventToJSONEventTransformStream())
  .pipeThrough(new EventToTextTransformStream({ indent: 2 }));
```

## SAY Events

| `name` | Extra fields |
|--------|--------------|
| `startDocument` | `kind: "yaml"` |
| `endDocument` | – |
| `comment` | `comment: string` (emitted when `comments: true`) |
| `startMap` / `endMap` | `flow?: boolean`, `anchor?: string`, `tag?: string` |
| `startArray` / `endArray` | `flow?: boolean`, `anchor?: string`, `tag?: string` |
| `key` | `key: string` |
| `scalar` | `type: "string" \| "number" \| "boolean" \| "null"`, `value`, `style?: "plain" \| "single" \| "double" \| "literal" \| "folded"`, `anchor?: string`, `tag?: string` |
| `alias` | `alias: string` |

For full options, error classes, and usage examples, see the [root README](../../README.md).

## See Also

- [YAML 1.2.2 Specification](https://yaml.org/spec/1.2.2/)
- [YAML 1.2 Core Schema](https://yaml.org/spec/1.2.2/#103-core-schema)
- [RFC 9512 — The `application/yaml` Media Type](https://datatracker.ietf.org/doc/html/rfc9512)
- [WHATWG Streams Standard](https://streams.spec.whatwg.org/)

## License

[MIT](./LICENSE)
