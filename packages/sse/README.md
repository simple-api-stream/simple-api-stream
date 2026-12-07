# @simple-api-stream/sse

Streaming Server-Sent Events (`text/event-stream`) parser, serializer, and Fetch `Response` helper built on the [Web Streams API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Streams_API).

## Installation

```bash
npm install @simple-api-stream/sse
```

Requires Node.js **>= 24** or any runtime supporting Web Streams and async iteration of `ReadableStream`.

## Features

| Export | Type | Input | Output |
|--------|------|-------|--------|
| [`TextToEventTransformStream`](./src/TextToEventTransformStream.ts) | `TransformStream` | SSE text (`string` chunks) | [`StreamEvent`](./src/event-interface/SSEEventInterface.ts) objects |
| [`TextToEventWritableStream`](./src/TextToEventWritableStream.ts) | `WritableStream` | SSE text (`string` chunks) | Calls an [`EventHandler`](./src/interface/index.ts) |
| [`EventToTextTransformStream`](./src/EventToTextTransformStream.ts) | `TransformStream` | [`StreamEvent`](./src/event-interface/SSEEventInterface.ts) objects | SSE text (`text/event-stream`) |
| [`EventToObjectTransformStream<T>`](./src/EventToObjectTransformStream.ts) | `TransformStream` | SSE events | [`SSEMessage`](./src/event-interface/SSEMessage.ts) objects or mapped `T` |
| [`ObjectToEventTransformStream<T>`](./src/ObjectToEventTransformStream.ts) | `TransformStream` | `SSEMessage` objects (or mapped `T`) | SSE events |
| [`ResolveToEventReadableStream`](./src/ResolveToEventReadableStream.ts) | `ReadableStream` | Method calls ([`EventResolver`](./src/interface/index.ts)) | SSE events |
| [`parseResponse<T>`](./src/parseResponse.ts) | Helper function | Fetch `Response` / `Request` (`ResponseLike`) | `ReadableStream<T>` (`SSEMessage` or mapped `T`) |
| [`SSEEventToJSONEventTransformStream`](./src/json/SSEEventToJSONEventTransformStream.ts) (`./json`) | `TransformStream` | SSE events | SAJ events (parses JSON `data:` payloads or emits `{ data, event?, id?, retry? }` objects) |
| [`JSONEventToSSEEventTransformStream`](./src/json/JSONEventToSSEEventTransformStream.ts) (`./json`) | `TransformStream` | SAJ events | SSE events (`mode: "payload"` or `"message"`) |

## Usage

```ts
import { parseResponse } from "@simple-api-stream/sse";

const response = await fetch("https://example.com/events");
for await (const msg of parseResponse(response)) {
  console.log(msg.event ?? "message", msg.data, msg.id);
}
```

Or compose the underlying Web Streams directly:

```ts
import {
  TextToEventTransformStream,
  EventToTextTransformStream,
} from "@simple-api-stream/sse";

const sseText = inputTextStream
  .pipeThrough(new TextToEventTransformStream({ comments: true }))
  .pipeThrough(new EventToTextTransformStream({ comments: true }));
```

## SSE Events

| `name` | Extra fields |
|--------|--------------|
| `startDocument` | `kind: "sse"` |
| `endDocument` | – |
| `comment` | `comment: string` (emitted when `comments: true`) |
| `message` | `data: string`, `event?: string`, `id?: string`, `retry?: number` |

For full options and usage examples, see the [root README](../../README.md).

## See Also

- [WHATWG HTML Living Standard — Server-Sent Events (`text/event-stream`)](https://html.spec.whatwg.org/multipage/server-sent-events.html)
- [WHATWG Fetch Standard](https://fetch.spec.whatwg.org/)
- [WHATWG Streams Standard](https://streams.spec.whatwg.org/)

## License

[MIT](./LICENSE)
