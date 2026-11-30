# @simple-api-stream/msgpack

Streaming MessagePack (SAMP = Simple API for MessagePack) parser, object materializer, serializer, and optional JSON (SAJ) bridge built on the [Web Streams API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Streams_API).

Works with Fetch `Response` bodies (`application/msgpack`), `WebSocketStream`, `WebTransport`, and Node.js sockets (`Duplex.toWeb(socket)`).

## Installation

```bash
npm install @simple-api-stream/msgpack
```

Requires Node.js **>= 24** or any runtime supporting Web Streams and async iteration of `ReadableStream`.

## Features

| Export | Type | Input | Output |
|--------|------|-------|--------|
| [`MsgPackBinaryToSAMPTransformStream`](./src/MsgPackBinaryToSAMPTransformStream.ts) | `TransformStream` | MessagePack bytes (`Uint8Array` chunks) | [`SAMPEventInterface`](./src/event-interface/SAMPEventInterface.ts) objects |
| [`MsgPackBinaryToSAMPEventWritableStream`](./src/MsgPackBinaryToSAMPEventWritableStream.ts) | `WritableStream` | MessagePack bytes (`Uint8Array` chunks) | Calls a [`SAMPHandler`](./src/interface/index.ts) |
| [`SAMPToObjectTransformStream<T>`](./src/SAMPToObjectTransformStream.ts) | `TransformStream` | SAMP events | JavaScript values of type `T` |
| [`ObjectToSAMPTransformStream<T>`](./src/ObjectToSAMPTransformStream.ts) | `TransformStream` | JavaScript values | SAMP events |
| [`SAMPToMsgPackBinaryTransformStream`](./src/SAMPToMsgPackBinaryTransformStream.ts) | `TransformStream` | SAMP events | MessagePack bytes (`Uint8Array`) |
| [`ResolveToSAMPReadableStream`](./src/ResolveToSAMPReadableStream.ts) | `ReadableStream` | Method calls ([`SAMPResolver`](./src/interface/index.ts)) | SAMP events |
| [`parseMsgPackResponse<T>`](./src/parseMsgPackResponse.ts) | Helper function | Fetch `Response` | `ReadableStream<T>` (reconstructed MessagePack values) |
| [`SAMPToSAJTransformStream`](./src/json/SAMPToSAJTransformStream.ts) (`@simple-api-stream/msgpack/json`) | `TransformStream` | SAMP events | SAJ events (`@simple-api-stream/json` optional peer) |
| [`SAJToSAMPTransformStream`](./src/json/SAJToSAMPTransformStream.ts) (`@simple-api-stream/msgpack/json`) | `TransformStream` | SAJ events | SAMP events (`@simple-api-stream/json` optional peer) |

## Usage

```ts
import { parseMsgPackResponse } from "@simple-api-stream/msgpack";

const response = await fetch("https://example.com/data.msgpack");
for await (const value of parseMsgPackResponse(response)) {
  console.log("Parsed MessagePack:", value);
}
```

Or compose the underlying Web Streams directly (e.g. with concatenated messages over a socket / `WebSocketStream` / `WebTransport`):

```ts
import {
  MsgPackBinaryToSAMPTransformStream,
  SAMPToObjectTransformStream,
} from "@simple-api-stream/msgpack";

const messages = byteStream
  .pipeThrough(new MsgPackBinaryToSAMPTransformStream({ multiple: true }))
  .pipeThrough(new SAMPToObjectTransformStream());

for await (const msg of messages) {
  console.log("Message:", msg);
}
```

### Converting MessagePack to JSON (`@simple-api-stream/msgpack/json`)

```ts
import { MsgPackBinaryToSAMPTransformStream } from "@simple-api-stream/msgpack";
import { SAMPToSAJTransformStream } from "@simple-api-stream/msgpack/json";
import { SAJToJSONTextTransformStream } from "@simple-api-stream/json";

const jsonText = byteStream
  .pipeThrough(new MsgPackBinaryToSAMPTransformStream())
  .pipeThrough(new SAMPToSAJTransformStream())
  .pipeThrough(new SAJToJSONTextTransformStream({ indent: 2 }));
```

## SAMP Events

| `name` | Extra fields |
|--------|--------------|
| `startDocument` | `kind: "msgpack"` |
| `endDocument` | – |
| `error` | `error: unknown` (emitted when `errorToEvent: true`) |
| `startArray` / `endArray` | `length?: number` |
| `startMap` / `endMap` | `length?: number` (entries follow as alternating key and value sequences) |
| `value` | `type: "integer" \| "float" \| "string" \| "bytes" \| "boolean" \| "null" \| "ext"`, `value`, `precision?: 32 \| 64`, `extType?: number` |

For full options, error classes, and usage examples, see the [root README](../../README.md).

## See Also

- [MessagePack Specification](https://github.com/msgpack/msgpack/blob/master/spec.md)
- [WHATWG Streams Standard](https://streams.spec.whatwg.org/)

## License

[MIT](./LICENSE)
