# @simple-api-stream/urlencoded

Streaming **`application/x-www-form-urlencoded`** (SAU = Simple API for URL-encoded) binary parser, serializer, `[key, value]` / `URLSearchParams` / object converters, imperative builder, and Fetch `Response` / `Request` helper built on the [Web Streams API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Streams_API).

- Zero external runtime dependencies
- Byte-level incremental parsing (`BinaryToEvent*`) compliant with the [WHATWG URL Standard (`application/x-www-form-urlencoded`)](https://url.spec.whatwg.org/#urlencoded-parsing), plus UTF-8 `TextToEvent*` / `EventToTextTransformStream` wrappers and optional `@simple-api-stream/urlencoded/json` bridge
- Streams `[key, value]` (`UrlEncodedEntry`) tuples by default with O(1) memory, with type-safe `mode` switching (`"entries"` | `"urlSearchParams"` | `"object"`) on both `EventToObjectTransformStream` and `ObjectToEventTransformStream`
- Built-in resource limits (`maxEntries`, `maxKeyBytes`, `maxValueBytes`), optional `strict` percent-decoding, custom `encoding` (`charset`), and optional leading `?` stripping

## Installation

```bash
npm install @simple-api-stream/urlencoded
```

Requires Node.js **>= 24** or any runtime supporting Web Streams and async iteration of `ReadableStream`.

## Quick Start

```ts
import { parseResponse } from "@simple-api-stream/urlencoded";

const request = new Request("https://example.com/submit", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: "name=Alice+Smith&tag=web&tag=streams",
});

// Default (`mode: "entries"`): streams [string, string] tuples with O(1) memory
for await (const [key, value] of parseResponse(request)) {
  console.log(key, value);
}

// `mode: "urlSearchParams"` -> ReadableStream<URLSearchParams>
for await (const params of parseResponse(request, { object: { mode: "urlSearchParams" } })) {
  console.log(params.getAll("tag"));
}

// `mode: "object"` -> ReadableStream<Record<string, string | string[]>> (or Record<string, string> / string[] based on `duplicates`)
for await (const form of parseResponse(request, { object: { mode: "object" } })) {
  console.log(form);
}
```

Or stream into an `application/x-www-form-urlencoded` body:

```ts
import {
  EventToBinaryTransformStream,
  ObjectToEventTransformStream,
} from "@simple-api-stream/urlencoded";

// Default (`mode: "entries"`): accepts [key, value] tuples
const body = ReadableStream.from(new URLSearchParams([["name", "Alice Smith"], ["lang", "日本語"]]))
  .pipeThrough(new ObjectToEventTransformStream())
  .pipeThrough(new EventToBinaryTransformStream());

// `mode: "object"`: accepts plain objects (1 object = 1 document)
const bodyFromObj = ReadableStream.from([{ name: "Alice Smith", tag: ["web", "streams"] }])
  .pipeThrough(new ObjectToEventTransformStream({ mode: "object" }))
  .pipeThrough(new EventToBinaryTransformStream());
```

For full options and usage examples, see the [root README](../../README.md).

## See Also

- [WHATWG URL Standard — `application/x-www-form-urlencoded`](https://url.spec.whatwg.org/#application/x-www-form-urlencoded)
- [WHATWG Streams Standard](https://streams.spec.whatwg.org/)

## License

[MIT](./LICENSE)
