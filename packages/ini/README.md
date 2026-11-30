# @simple-api-stream/ini

Streaming INI (SAI = Simple API for INI) parser, object materializer, serializer, and optional TOML (SAT) and JSON (SAJ) bridges built on the [Web Streams API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Streams_API).

## Installation

```bash
npm install @simple-api-stream/ini
```

Requires Node.js **>= 24** or any runtime supporting Web Streams and async iteration of `ReadableStream`.

## Features

| Export | Type | Input | Output |
|--------|------|-------|--------|
| [`TextToEventTransformStream`](./src/TextToEventTransformStream.ts) | `TransformStream` | INI text (`string` chunks) | [`SAIEventInterface`](./src/event-interface/SAIEventInterface.ts) objects |
| [`TextToEventWritableStream`](./src/TextToEventWritableStream.ts) | `WritableStream` | INI text (`string` chunks) | Calls a [`SAIHandler`](./src/interface/SAIHandler.ts) |
| [`EventToObjectTransformStream<T>`](./src/EventToObjectTransformStream.ts) | `TransformStream` | SAI events | JavaScript objects of type `T` |
| [`ObjectToEventTransformStream<T>`](./src/ObjectToEventTransformStream.ts) | `TransformStream` | JavaScript plain objects | SAI events |
| [`EventToTextTransformStream`](./src/EventToTextTransformStream.ts) | `TransformStream` | SAI events | INI text |
| [`ResolveToEventReadableStream`](./src/ResolveToEventReadableStream.ts) | `ReadableStream` | Method calls ([`SAIResolver`](./src/interface/SAIResolver.ts)) | SAI events |
| [`parseResponse<T>`](./src/parseResponse.ts) | Helper function | Fetch `Response` | `ReadableStream<T>` (reconstructed INI objects) |
| [`INIEventToTOMLEventTransformStream`](./src/toml/INIEventToTOMLEventTransformStream.ts) (`@simple-api-stream/ini/toml`) | `TransformStream` | SAI events | SAT events (`@simple-api-stream/toml` optional peer) |
| [`TOMLEventToINIEventTransformStream`](./src/toml/TOMLEventToINIEventTransformStream.ts) (`@simple-api-stream/ini/toml`) | `TransformStream` | SAT events | SAI events (`@simple-api-stream/toml` optional peer) |
| [`INIEventToJSONEventTransformStream`](./src/json/INIEventToJSONEventTransformStream.ts) (`@simple-api-stream/ini/json`) | `TransformStream` | SAI events | SAJ events (`@simple-api-stream/json` optional peer) |
| [`JSONEventToINIEventTransformStream`](./src/json/JSONEventToINIEventTransformStream.ts) (`@simple-api-stream/ini/json`) | `TransformStream` | SAJ events | SAI events (`@simple-api-stream/json` optional peer) |

## Usage

```ts
import { parseResponse } from "@simple-api-stream/ini";

const response = await fetch("https://example.com/config.ini");
for await (const config of parseResponse(response)) {
  console.log("Parsed INI:", config);
}
```

Or compose the underlying Web Streams directly:

```ts
import {
  TextToEventTransformStream,
  EventToObjectTransformStream,
} from "@simple-api-stream/ini";

const objects = iniTextStream
  .pipeThrough(new TextToEventTransformStream())
  .pipeThrough(new EventToObjectTransformStream());

for await (const obj of objects) {
  console.log("Parsed INI:", obj);
}
```

### Converting INI to TOML (`@simple-api-stream/ini/toml`)

```ts
import { TextToEventTransformStream } from "@simple-api-stream/ini";
import { INIEventToTOMLEventTransformStream } from "@simple-api-stream/ini/toml";
import { EventToTextTransformStream } from "@simple-api-stream/toml";

const tomlText = iniTextStream
  .pipeThrough(new TextToEventTransformStream({ comments: true }))
  .pipeThrough(new INIEventToTOMLEventTransformStream())
  .pipeThrough(new EventToTextTransformStream({ comments: true }));
```

### Converting INI to JSON (`@simple-api-stream/ini/json`)

```ts
import { TextToEventTransformStream } from "@simple-api-stream/ini";
import { INIEventToJSONEventTransformStream } from "@simple-api-stream/ini/json";
import { EventToTextTransformStream } from "@simple-api-stream/json";

const jsonText = iniTextStream
  .pipeThrough(new TextToEventTransformStream())
  .pipeThrough(new INIEventToJSONEventTransformStream())
  .pipeThrough(new EventToTextTransformStream({ indent: 2 }));
```

## SAI Events

| `name` | Extra fields |
|--------|--------------|
| `startDocument` | `kind: "ini"` |
| `endDocument` | – |
| `comment` | `comment: string`, `prefix?: string` (emitted when `comments: true`) |
| `section` | `section: string` (`[section]`) |
| `entry` | `key: string`, `value: string` (`key = value`) |

For full options, error classes, and usage examples, see the [root README](../../README.md).

## See Also

- [INI file — Wikipedia](https://en.wikipedia.org/wiki/INI_file)
- [TOML v1.0.0 Specification](https://toml.io/en/v1.0.0)
- [WHATWG Streams Standard](https://streams.spec.whatwg.org/)

## License

[MIT](./LICENSE)
