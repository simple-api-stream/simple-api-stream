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
| [`CBORBinaryToSACBTransformStream`](./src/CBORBinaryToSACBTransformStream.ts) | `TransformStream` | CBOR bytes (`Uint8Array` chunks) | [`SACBEventInterface`](./src/event-interface/SACBEventInterface.ts) objects |
| [`CBORBinaryToSACBEventWritableStream`](./src/CBORBinaryToSACBEventWritableStream.ts) | `WritableStream` | CBOR bytes (`Uint8Array` chunks) | Calls a [`SACBHandler`](./src/interface/SACBHandler.ts) |
| [`SACBToObjectTransformStream<T>`](./src/SACBToObjectTransformStream.ts) | `TransformStream` | SACB events | JavaScript values of type `T` |
| [`ObjectToSACBTransformStream<T>`](./src/ObjectToSACBTransformStream.ts) | `TransformStream` | JavaScript values | SACB events |
| [`SACBToCBORBinaryTransformStream`](./src/SACBToCBORBinaryTransformStream.ts) | `TransformStream` | SACB events | CBOR bytes (`Uint8Array`) |
| [`ResolveToSACBReadableStream`](./src/ResolveToSACBReadableStream.ts) | `ReadableStream` | Method calls ([`SACBResolver`](./src/interface/SACBResolver.ts)) | SACB events |
| [`parseCBORResponse<T>`](./src/parseCBORResponse.ts) | Helper function | Fetch `Response` | `ReadableStream<T>` (reconstructed CBOR values; auto-detects `application/cbor-seq`) |
| [`SACBToSAJTransformStream`](./src/json/SACBToSAJTransformStream.ts) (`@simple-api-stream/cbor/json`) | `TransformStream` | SACB events | SAJ events (`@simple-api-stream/json` optional peer) |
| [`SAJToSACBTransformStream`](./src/json/SAJToSACBTransformStream.ts) (`@simple-api-stream/cbor/json`) | `TransformStream` | SAJ events | SACB events (`@simple-api-stream/json` optional peer) |

## Usage

```ts
import { parseCBORResponse } from "@simple-api-stream/cbor";

const response = await fetch("https://example.com/data.cbor");
for await (const value of parseCBORResponse(response)) {
  console.log("Parsed CBOR:", value);
}
```

Or compose the underlying Web Streams directly:

```ts
import {
  CBORBinaryToSACBTransformStream,
  SACBToObjectTransformStream,
} from "@simple-api-stream/cbor";

const values = cborByteStream
  .pipeThrough(new CBORBinaryToSACBTransformStream())
  .pipeThrough(new SACBToObjectTransformStream());

for await (const value of values) {
  console.log("Parsed CBOR:", value);
}
```

### Converting CBOR to JSON (`@simple-api-stream/cbor/json`)

```ts
import { CBORBinaryToSACBTransformStream } from "@simple-api-stream/cbor";
import { SACBToSAJTransformStream } from "@simple-api-stream/cbor/json";
import { SAJToJSONTextTransformStream } from "@simple-api-stream/json";

const jsonText = cborByteStream
  .pipeThrough(new CBORBinaryToSACBTransformStream())
  .pipeThrough(new SACBToSAJTransformStream())
  .pipeThrough(new SAJToJSONTextTransformStream({ indent: 2 }));
```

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
