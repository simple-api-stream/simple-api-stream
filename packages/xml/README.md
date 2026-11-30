# @simple-api-stream/xml

Streaming XML (SAX = Simple API for XML) parser, AST/DOM converters, serializer, and optional JSON (SAJ) bridge built on the [Web Streams API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Streams_API).

## Installation

```bash
npm install @simple-api-stream/xml
```

Requires Node.js **>= 24** or any runtime supporting Web Streams and async iteration of `ReadableStream`.

## Features

| Export | Type | Input | Output |
|--------|------|-------|--------|
| [`TextToEventTransformStream`](./src/TextToEventTransformStream.ts) | `TransformStream` | XML text (`string` chunks) | [`SAXEventInterface`](./src/event-interface/SAXEventInterface.ts) objects |
| [`TextToEventWritableStream`](./src/TextToEventWritableStream.ts) | `WritableStream` | XML text (`string` chunks) | Calls a [`SAXHandler`](./src/interface/SAXHandler.ts) |
| [`EventToObjectTransformStream<T>`](./src/EventToObjectTransformStream.ts) | `TransformStream` | SAX events | Lightweight plain-object XML AST (`XMLDocumentNode`) or mapped `T` |
| [`ObjectToEventTransformStream<T>`](./src/ObjectToEventTransformStream.ts) | `TransformStream` | Lightweight XML AST (`XMLNode`) or mapped `T` | SAX events |
| [`EventToDOMTransformStream<T>`](./src/EventToDOMTransformStream.ts) | `TransformStream` | SAX events | DOM `Document` or `DocumentFragment` |
| [`DOMToEventTransformStream`](./src/DOMToEventTransformStream.ts) | `TransformStream` | DOM-like nodes (`DOMNodeLike`) | SAX events |
| [`EventToTextTransformStream`](./src/EventToTextTransformStream.ts) | `TransformStream` | SAX events | XML text |
| [`ResolveToEventReadableStream`](./src/ResolveToEventReadableStream.ts) | `ReadableStream` | Method calls ([`SAXResolver`](./src/interface/SAXResolver.ts)) | SAX events |
| [`parseResponse<T>`](./src/parseResponse.ts) | Helper function | Fetch `Response` | `ReadableStream<T>` (`XMLDocumentNode` or mapped `T`) |
| [`XMLEventToJSONEventTransformStream`](./src/json/XMLEventToJSONEventTransformStream.ts) (`@simple-api-stream/xml/json`) | `TransformStream` | SAX events | SAJ events (lossless `XMLDocumentNode` AST JSON, O(depth) streaming) |
| [`JSONEventToXMLEventTransformStream`](./src/json/JSONEventToXMLEventTransformStream.ts) (`@simple-api-stream/xml/json`) | `TransformStream` | SAJ events (`XMLNode` AST JSON) | SAX events |

## Usage

```ts
import { parseResponse } from "@simple-api-stream/xml";

const response = await fetch("https://example.com/feed.xml");
for await (const doc of parseResponse(response)) {
  console.log("Parsed XML:", doc);
}
```

Or compose the underlying Web Streams directly:

```ts
import { TextToEventTransformStream } from "@simple-api-stream/xml";

const events = xmlTextStream.pipeThrough(new TextToEventTransformStream());

for await (const event of events) {
  if (event.name === "startElement")
    console.log(event.tagName, event.attrs);
}
```

### Converting XML to JSON (`@simple-api-stream/xml/json`)

```ts
import { TextToEventTransformStream } from "@simple-api-stream/xml";
import { XMLEventToJSONEventTransformStream } from "@simple-api-stream/xml/json";
import { EventToTextTransformStream } from "@simple-api-stream/json";

const jsonText = xmlTextStream
  .pipeThrough(new TextToEventTransformStream())
  .pipeThrough(new XMLEventToJSONEventTransformStream())
  .pipeThrough(new EventToTextTransformStream({ indent: 2 }));
```

## SAX Events

| `name` | Extra fields |
|--------|--------------|
| `startDocument` | `kind: "xml"` |
| `endDocument` | – |
| `startElement` | `tagName`, `attrs: Record<string, string>`, `selfClosing: boolean` |
| `endElement` | `tagName` |
| `text` | `text` (numeric references and XML/HTML5 named entities are unescaped) |
| `cdata` | `cdata` |
| `comment` | `comment` (preserved verbatim without entity unescaping) |
| `doctype` | `root`, `dtdType?: "PUBLIC" \| "SYSTEM"`, `identifier?`, `uri?`, `declarations?: string[]` |
| `processingInstruction` | `target`, `data`; `<?xml …?>` additionally has `version`, `encoding`, `standalone`, and `<?xml-stylesheet …?>` has `type`, `href` |

For full options, error classes, and usage examples, see the [root README](../../README.md).

## See Also

- [W3C Extensible Markup Language (XML) 1.0 (Fifth Edition)](https://www.w3.org/TR/xml/)
- [W3C Associating Style Sheets with XML documents (`<?xml-stylesheet ...?>`)](https://www.w3.org/TR/xml-stylesheet/)
- [WHATWG HTML Living Standard — Named Character References](https://html.spec.whatwg.org/multipage/named-characters.html)
- [WHATWG DOM Standard](https://dom.spec.whatwg.org/)
- [WHATWG Streams Standard](https://streams.spec.whatwg.org/)

## License

[MIT](./LICENSE)
