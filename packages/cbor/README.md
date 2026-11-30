# @simple-api-stream/cbor

Streaming CBOR (SACB = Simple API for CBOR, RFC 8949 / RFC 8742 `application/cbor-seq`) parser, object materializer, serializer, and optional JSON (SAJ) bridge built on the [Web Streams API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Streams_API).

## Installation

```bash
npm install @simple-api-stream/cbor
```

Requires Node.js **>= 24** or any runtime supporting Web Streams and async iteration of `ReadableStream`.

## Features

| Export | Type | Input | Output |
|--------|------|-------|--------|
| [`BinaryToEventTransformStream`](./src/BinaryToEventTransformStream.ts) | `TransformStream` | CBOR bytes (`Uint8Array` chunks) | [`SACBEventInterface`](./src/event-interface/SACBEventInterface.ts) objects |
| [`BinaryToEventWritableStream`](./src/BinaryToEventWritableStream.ts) | `WritableStream` | CBOR bytes (`Uint8Array` chunks) | Calls a [`SACBHandler`](./src/interface/SACBHandler.ts) |
| [`EventToObjectTransformStream<T>`](./src/EventToObjectTransformStream.ts) | `TransformStream` | SACB events | JavaScript values of type `T` |
| [`ObjectToEventTransformStream<T>`](./src/ObjectToEventTransformStream.ts) | `TransformStream` | JavaScript values | SACB events |
| [`EventToBinaryTransformStream`](./src/EventToBinaryTransformStream.ts) | `TransformStream` | SACB events | CBOR bytes (`Uint8Array`) |
| [`ResolveToEventReadableStream`](./src/ResolveToEventReadableStream.ts) | `ReadableStream` | Method calls ([`SACBResolver`](./src/interface/SACBResolver.ts)) | SACB events |
| [`parseResponse<T>`](./src/parseResponse.ts) | Helper function | Fetch `Response` | `ReadableStream<T>` (reconstructed CBOR values; auto-detects `application/cbor-seq`) |
| [`CBOREventToJSONEventTransformStream`](./src/json/CBOREventToJSONEventTransformStream.ts) (`@simple-api-stream/cbor/json`) | `TransformStream` | SACB events | SAJ events (`@simple-api-stream/json` optional peer) |
| [`JSONEventToCBOREventTransformStream`](./src/json/JSONEventToCBOREventTransformStream.ts) (`@simple-api-stream/cbor/json`) | `TransformStream` | SAJ events | SACB events (`@simple-api-stream/json` optional peer) |

## Usage

```ts
import { parseResponse } from "@simple-api-stream/cbor";

const response = await fetch("https://example.com/data.cbor");
for await (const value of parseResponse(response)) {
  console.log("Parsed CBOR:", value);
}
```

Or compose the underlying Web Streams directly:

```ts
import {
  BinaryToEventTransformStream,
  EventToObjectTransformStream,
} from "@simple-api-stream/cbor";

const values = cborByteStream
  .pipeThrough(new BinaryToEventTransformStream())
  .pipeThrough(new EventToObjectTransformStream());

for await (const value of values) {
  console.log("Parsed CBOR:", value);
}
```

### Converting CBOR to JSON (`@simple-api-stream/cbor/json`)

```ts
import { BinaryToEventTransformStream } from "@simple-api-stream/cbor";
import { CBOREventToJSONEventTransformStream } from "@simple-api-stream/cbor/json";
import { EventToTextTransformStream } from "@simple-api-stream/json";

const jsonText = cborByteStream
  .pipeThrough(new BinaryToEventTransformStream())
  .pipeThrough(new CBOREventToJSONEventTransformStream())
  .pipeThrough(new EventToTextTransformStream({ indent: 2 }));
```

### Semantic Tags (Custom Types)

CBOR semantic tags (Major Type 6) are supported end-to-end:

- **Built-in RFC 8949 tags (`tags: true`, default)**: Tag 0/1 (`Date`) and Tag 2/3 (`bigint` bignums) are decoded automatically, and `Date` / out-of-64-bit `bigint` values are encoded automatically.
- **Custom encoders & decoders**: Pass `encodeTag` to `ObjectToEventTransformStream` and `tags` to `EventToObjectTransformStream`:

```ts
import {
  BinaryToEventTransformStream,
  ObjectToEventTransformStream,
  EventToBinaryTransformStream,
  EventToObjectTransformStream,
} from "@simple-api-stream/cbor";

class CustomURI {
  href: string;
  constructor(href: string) {
    this.href = href;
  }
}

// Encode custom class -> Tag 32 (URI)
const encoded = sourceStream
  .pipeThrough(new ObjectToEventTransformStream({
    encodeTag: (value) =>
      value instanceof CustomURI ? { tag: 32, value: value.href } : undefined,
  }))
  .pipeThrough(new EventToBinaryTransformStream());

// Decode Tag 32 -> custom class
const decoded = encoded
  .pipeThrough(new BinaryToEventTransformStream())
  .pipeThrough(new EventToObjectTransformStream({
    tags: {
      32: (value) => new CustomURI(String(value)),
    },
  }));
```

- **Unknown tags**: Pass `preserveUnknownTags: true` to preserve unregistered tags as `CBORTaggedValue(tag, value)` instances, which also round-trip through `ObjectToEventTransformStream`.

## SACB Events

| `name` | Extra fields |
|--------|--------------|
| `startDocument` | `kind: "cbor"` |
| `endDocument` | – |
| `error` | `error: unknown` (emitted when `errorToEvent: true`) |
| `startArray` / `endArray` | `length?: number`, `indefinite?: boolean` |
| `startMap` / `endMap` | `length?: number`, `indefinite?: boolean` (entries follow as alternating key and value sequences) |
| `tag` | `tag: number \| bigint` |
| `value` | `type: "integer" \| "float" \| "string" \| "bytes" \| "boolean" \| "null" \| "undefined" \| "simple"`, `value`, `precision?: 16 \| 32 \| 64` |

For full options, error classes, and usage examples, see the [root README](../../README.md).

## See Also

- [RFC 8949 — Concise Binary Object Representation (CBOR)](https://datatracker.ietf.org/doc/html/rfc8949)
- [RFC 8742 — Concise Binary Object Representation (CBOR) Sequences](https://datatracker.ietf.org/doc/html/rfc8742)
- [WHATWG Streams Standard](https://streams.spec.whatwg.org/)

## License

[MIT](./LICENSE)
