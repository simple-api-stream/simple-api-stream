# @simple-api-stream/protobuf

Streaming **Protocol Buffers (Protobuf) wire-format** (SAPB = Simple API for Protobuf) parser, serializer, schema-less wire object converters, imperative builder, and Fetch `Response` / `Request` helper built on the [Web Streams API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Streams_API).

- Zero external runtime dependencies — no `.proto` schema required
- Incremental chunk-by-chunk wire-format parsing (`VARINT`, `I64`, `LEN`, `SGROUP`, `EGROUP`, `I32`)
- Native support for **varint length-delimited message streams** (`delimited: true`)
- Built-in ZigZag, signed varint, fixed32/fixed64 (int/uint/float/double), and packed repeated field helpers

## Installation

```bash
npm install @simple-api-stream/protobuf
```

Requires Node.js **>= 24** or any runtime supporting Web Streams and async iteration of `ReadableStream`.

## Quick Start

```ts
import { parseResponse } from "@simple-api-stream/protobuf";

const response = await fetch("https://example.com/messages.pb");
for await (const msg of parseResponse(response, { parser: { delimited: true } })) {
  console.log(msg.fields);
}
```

Or build wire-format messages imperatively:

```ts
import {
  EventToBinaryTransformStream,
  ResolveToEventReadableStream,
  doubleToFixed64,
  encodeZigZag32,
} from "@simple-api-stream/protobuf";

const body = new ResolveToEventReadableStream((r) => {
  r.startDocument();
  r.startMessage();
  r.fieldVarint(1, encodeZigZag32(-42));
  r.fieldLengthDelimited(2, "hello");
  r.fieldFixed64(3, doubleToFixed64(3.14));
  r.endMessage();
  r.endDocument();
}).pipeThrough(new EventToBinaryTransformStream({ delimited: true }));
```

For full options and usage examples, see the [root README](../../README.md).

## See Also

- [Protocol Buffers Encoding (Binary Wire Format)](https://protobuf.dev/programming-guides/encoding/)
- [Protocol Buffers Techniques — Streaming Multiple Messages (Length-Delimited)](https://protobuf.dev/programming-guides/techniques/#streaming)
- [WHATWG Streams Standard](https://streams.spec.whatwg.org/)

## License

[MIT](./LICENSE)
