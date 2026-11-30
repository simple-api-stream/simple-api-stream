# @simple-api-stream/toml

Streaming TOML (SAT = Simple API for TOML) parser, object materializer, serializer, and optional JSON (SAJ) bridge built on the [Web Streams API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Streams_API).

## Installation

```bash
npm install @simple-api-stream/toml
```

Requires Node.js **>= 24** or any runtime supporting Web Streams and async iteration of `ReadableStream`.

## Features

| Export | Type | Input | Output |
|--------|------|-------|--------|
| [`TextToEventTransformStream`](./src/TextToEventTransformStream.ts) | `TransformStream` | TOML text (`string` chunks) | [`SATEventInterface`](./src/event-interface/SATEventInterface.ts) objects |
| [`TextToEventWritableStream`](./src/TextToEventWritableStream.ts) | `WritableStream` | TOML text (`string` chunks) | Calls a [`SATHandler`](./src/interface/SATHandler.ts) |
| [`EventToObjectTransformStream<T>`](./src/EventToObjectTransformStream.ts) | `TransformStream` | SAT events | JavaScript objects of type `T` |
| [`ObjectToEventTransformStream<T>`](./src/ObjectToEventTransformStream.ts) | `TransformStream` | JavaScript table objects | SAT events |
| [`EventToTextTransformStream`](./src/EventToTextTransformStream.ts) | `TransformStream` | SAT events | TOML text |
| [`ResolveToEventReadableStream`](./src/ResolveToEventReadableStream.ts) | `ReadableStream` | Method calls ([`SATResolver`](./src/interface/SATResolver.ts)) | SAT events |
| [`parseResponse<T>`](./src/parseResponse.ts) | Helper function | Fetch `Response` | `ReadableStream<T>` (reconstructed TOML table objects) |
| [`TOMLEventToJSONEventTransformStream`](./src/json/TOMLEventToJSONEventTransformStream.ts) (`@simple-api-stream/toml/json`) | `TransformStream` | SAT events | SAJ events (`@simple-api-stream/json` optional peer) |
| [`JSONEventToTOMLEventTransformStream`](./src/json/JSONEventToTOMLEventTransformStream.ts) (`@simple-api-stream/toml/json`) | `TransformStream` | SAJ events | SAT events (`@simple-api-stream/json` optional peer) |

## Usage

```ts
import { parseResponse } from "@simple-api-stream/toml";

const response = await fetch("https://example.com/config.toml");
for await (const config of parseResponse(response)) {
  console.log("Parsed TOML:", config);
}
```

Or compose the underlying Web Streams directly:

```ts
import {
  TextToEventTransformStream,
  EventToObjectTransformStream,
} from "@simple-api-stream/toml";

const objects = tomlTextStream
  .pipeThrough(new TextToEventTransformStream())
  .pipeThrough(new EventToObjectTransformStream());

for await (const obj of objects) {
  console.log("Parsed TOML:", obj);
}
```

### Converting TOML to JSON (`@simple-api-stream/toml/json`)

```ts
import { TextToEventTransformStream } from "@simple-api-stream/toml";
import { TOMLEventToJSONEventTransformStream } from "@simple-api-stream/toml/json";
import { EventToTextTransformStream } from "@simple-api-stream/json";

const jsonText = tomlTextStream
  .pipeThrough(new TextToEventTransformStream())
  .pipeThrough(new TOMLEventToJSONEventTransformStream())
  .pipeThrough(new EventToTextTransformStream({ indent: 2 }));
```

## SAT Events

| `name` | Extra fields |
|--------|--------------|
| `startDocument` | `kind: "toml"` |
| `endDocument` | – |
| `comment` | `comment: string` (emitted when `comments: true`) |
| `table` | `path: string[]` (`[a.b]`) |
| `arrayTable` | `path: string[]` (`[[a.b]]`) |
| `key` | `path: string[]` (`a.b = ...`) |
| `startArray` / `endArray` | – |
| `startInlineTable` / `endInlineTable` | – |
| `value` | `type: "string" \| "integer" \| "float" \| "boolean" \| "offsetDateTime" \| "localDateTime" \| "localDate" \| "localTime"`, `value` |

For full options, error classes, and usage examples, see the [root README](../../README.md).

## See Also

- [TOML v1.0.0 Specification](https://toml.io/en/v1.0.0)
- [RFC 3339 — Date and Time on the Internet: Timestamps](https://datatracker.ietf.org/doc/html/rfc3339)
- [WHATWG Streams Standard](https://streams.spec.whatwg.org/)

## License

[MIT](./LICENSE)
