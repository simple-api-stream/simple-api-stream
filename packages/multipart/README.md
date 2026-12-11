# @simple-api-stream/multipart

Streaming multipart (`multipart/form-data`, `multipart/mixed`, `multipart/byteranges`, …; RFC 2046 / RFC 7578) parser, serializer, and Fetch `Response` / `Request` helpers built on the [Web Streams API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Streams_API).

- Zero external runtime dependencies
- End-to-end pull-driven backpressure (each part's body is a `ReadableStream<Uint8Array>`)
- Native `await using` (`Symbol.asyncDispose`) support for deterministic draining of skipped parts
- Two composable layers:
  - **Type 1 (`BinaryToEventTransformStream` / `EventToBinaryTransformStream`)**: `StartDocument` → `StartPart` → `PartHeader` (×n) → `PartBody` (`ReadableStream`) → `EndPart` → `EndDocument`
  - **Type 2 (`EventToResponseTransformStream` / `ResponseToEventTransformStream`)**: `StartDocument` → `PartResponse` (`Response`, `Headers`, `fieldName`, `filename`, `contentType`) → `EndDocument` (and `ResponseToEventTransformStream` also accepts plain Fetch `Response` streams)
- Direct composition with other `@simple-api-stream/*` packages (pass `part.response` straight into `json.parseResponse(part.response)`, `csv.parseResponse(part.response)`, or nested `multipart.parseResponse(part.response)`)

## Installation

```bash
npm install @simple-api-stream/multipart
```

Requires Node.js **>= 24** or any runtime supporting Web Streams and async iteration of `ReadableStream`. The `await using` cleanup APIs additionally require `AsyncDisposable` (`Symbol.asyncDispose`) support.

## Quick Start

```ts
import { parseResponse } from "@simple-api-stream/multipart";

// Accepts Fetch Response, Fetch Request, or any { headers, body } object
for await (await using part of parseResponse(request)) {
  if (part.fieldName !== "file") continue; // unread bytes are drained automatically
  console.log(part.filename, part.contentType);
  const text = await part.response.text();
  console.log(text);
}
```

Or compose the underlying Web Streams directly:

```ts
import {
  BinaryToEventTransformStream,
  EventToResponseTransformStream,
} from "@simple-api-stream/multipart";

const stream = response.body!
  .pipeThrough(new BinaryToEventTransformStream({ boundary }))
  .pipeThrough(new EventToResponseTransformStream());

for await (await using event of stream) {
  if (event.name !== "partResponse") continue;
  console.log(event.fieldName, await event.response.text());
}
```

## Serialization

`EventToBinaryTransformStream` accepts both Type 1 and Type 2 events:

```ts
import { EventToBinaryTransformStream, parseResponse } from "@simple-api-stream/multipart";

const serializer = new EventToBinaryTransformStream();
const reencoded = parseResponse(response).pipeThrough(serializer);
const outResponse = new Response(reencoded, {
  headers: { "Content-Type": serializer.getContentType() },
});
```

## Imperative Builder (`ResolveToEventReadableStream`)

```ts
import {
  EventToBinaryTransformStream,
  ResolveToEventReadableStream,
} from "@simple-api-stream/multipart";

const serializer = new EventToBinaryTransformStream();
const body = new ResolveToEventReadableStream((r) => {
  r.startDocument();
  r.startPart();
  r.partHeader("Content-Disposition", "form-data; name=\"title\"");
  r.partBody("Hello!");
  r.endPart();
  r.partResponse(new Response(JSON.stringify({ ok: true }), {
    headers: {
      "Content-Disposition": "form-data; name=\"data\"; filename=\"data.json\"",
      "Content-Type": "application/json",
    },
  }));
  r.endDocument();
}).pipeThrough(serializer);
```

For full options and usage examples, see the [root README](../../README.md).

## See Also

- [RFC 2046 — Multipurpose Internet Mail Extensions (MIME) Part Two: Media Types (Section 5.1 Multipart Media Type)](https://datatracker.ietf.org/doc/html/rfc2046#section-5.1)
- [RFC 7578 — Returning Values from Forms: `multipart/form-data`](https://datatracker.ietf.org/doc/html/rfc7578)
- [RFC 6266 — Use of the `Content-Disposition` Header Field in the Hypertext Transfer Protocol (HTTP)](https://datatracker.ietf.org/doc/html/rfc6266)
- [RFC 5987 — Character Set and Language Encoding for Hypertext Transfer Protocol (HTTP) Header Field Parameters](https://datatracker.ietf.org/doc/html/rfc5987)
- [WHATWG Fetch Standard](https://fetch.spec.whatwg.org/)
- [WHATWG Streams Standard](https://streams.spec.whatwg.org/)
- [TC39 Explicit Resource Management (`using` / `await using`)](https://github.com/tc39/proposal-explicit-resource-management)

## License

[MIT](./LICENSE)
