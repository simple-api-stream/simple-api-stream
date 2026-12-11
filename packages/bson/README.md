# @simple-api-stream/bson

Streaming **BSON 1.1** (SAB = Simple API for BSON) parser, serializer, object converters, imperative builder, Fetch `Response` / `Request` helper, and optional **MongoDB Extended JSON v2** bridge (`@simple-api-stream/bson/json`) built on the [Web Streams API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Streams_API).

- Zero external runtime dependencies
- Incremental chunk-by-chunk binary parsing (handles concatenated `.bson` dumps via `multiple: true`)
- Full BSON 1.1 type support (`Double`, `String`, `Document`, `Array`, `Binary`, `ObjectId`, `Boolean`, `DateTime`, `Null`, `RegExp`, `JavaScript`, `CodeWithScope`, `Int32`, `Timestamp`, `Int64`, `Decimal128`, `MinKey`, `MaxKey`, plus legacy `Undefined`, `DBPointer`, `Symbol`)
- Optional `@simple-api-stream/bson/json` subpath for streaming BSON ↔ MongoDB Extended JSON v2 (`relaxed` / `canonical`)

## Installation

```bash
npm install @simple-api-stream/bson
```

Requires Node.js **>= 24** or any runtime supporting Web Streams and async iteration of `ReadableStream`.

## Quick Start

```ts
import { parseResponse } from "@simple-api-stream/bson";

const response = await fetch("https://example.com/dump.bson");
for await (const doc of parseResponse(response, { parser: { multiple: true } })) {
  console.log(doc);
}
```

Or stream BSON directly into Extended JSON text:

```ts
import { BinaryToEventTransformStream } from "@simple-api-stream/bson";
import { BSONEventToJSONEventTransformStream } from "@simple-api-stream/bson/json";
import { EventToTextTransformStream } from "@simple-api-stream/json";

const jsonStream = bsonByteStream
  .pipeThrough(new BinaryToEventTransformStream({ multiple: true }))
  .pipeThrough(new BSONEventToJSONEventTransformStream({ mode: "relaxed" }))
  .pipeThrough(new EventToTextTransformStream());
```

For full options and usage examples, see the [root README](../../README.md).

## See Also

- [BSON Specification 1.1](https://bsonspec.org/spec.html)
- [MongoDB Extended JSON v2 Specification](https://github.com/mongodb/specifications/blob/master/source/extended-json/extended-json.md)
- [MongoDB BSON Decimal128 Specification (IEEE 754-2008 BID)](https://github.com/mongodb/specifications/blob/master/source/bson-decimal128/decimal128.md)
- [WHATWG Streams Standard](https://streams.spec.whatwg.org/)

## License

[MIT](./LICENSE)
