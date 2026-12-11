# simple-api-stream

Streaming utilities for **incremental JSON, XML, CSV, TOML, INI, YAML, SSE, CBOR, MessagePack, Multipart, BSON, Protobuf wire-format, URL-encoded (`application/x-www-form-urlencoded`), and TAR archive processing** built on the [Web Streams API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Streams_API).

Text and binary streams are parsed chunk by chunk into a flat sequence of **events**: SAJ (Simple API for JSON) for JSON, SAX (Simple API for XML) for XML, SAC (Simple API for CSV) for CSV, SAT (Simple API for TOML) for TOML, SAI (Simple API for INI) for INI, SAY (Simple API for YAML) for YAML, SSE events for Server-Sent Events (`text/event-stream`), SACB (Simple API for CBOR) for CBOR / CBOR Sequences, SAMP (Simple API for MessagePack) for MessagePack, multipart events for RFC 2046 / RFC 7578 multipart streams, SAB (Simple API for BSON) for BSON 1.1, and SAPB (Simple API for Protobuf) for Protocol Buffers wire-format streams. You can consume the events directly, rebuild JavaScript objects from them, or turn them back into text/binary. Because every component is a standard `ReadableStream` / `WritableStream` / `TransformStream`, the pieces compose with `pipeThrough()` / `pipeTo()` and respect backpressure.

- Zero external runtime dependencies
- Works anywhere Web Streams are available (Node.js, browsers, Deno, Bun, …)
- Ships ESM builds with TypeScript type definitions (also directly `require()`-able via Node.js's `require(esm)`, enabled by default since Node.js 22.12; `engines` targets Node.js `>= 24`)
- Modular npm workspaces monorepo: install only the format packages you need

---

## ⚡ Quick Start

```ts
import { parseResponse } from "@simple-api-stream/json";

const response = await fetch("https://example.com/data.json");
for await (const obj of parseResponse(response)) {
  console.log(obj);
}
```

Or compose the underlying Web Streams directly:

```ts
import { TextToEventTransformStream, EventToObjectTransformStream } from "@simple-api-stream/json";

const response = await fetch("https://example.com/data.json");
const objects = response.body!
  .pipeThrough(new TextDecoderStream())
  .pipeThrough(new TextToEventTransformStream())
  .pipeThrough(new EventToObjectTransformStream());

for await (const obj of objects) {
  console.log(obj);
}
```

---

## 📦 Packages

| Package | npm | Description |
|---------|-----|-------------|
| [`@simple-api-stream/core`](./packages/core) | [![npm](https://img.shields.io/npm/v/@simple-api-stream/core)](https://www.npmjs.com/package/@simple-api-stream/core) | Shared event interfaces (`StartDocumentSAEventInterface`, `EndDocumentSAEventInterface`, `ErrorSAEventInterface`, `CommentSAEventInterface`), a parser interface (`SimpleApiParser`), and Fetch `Response` / `Request` helpers (`ResponseLike`, `responseToByteStream`, `responseToTextStream`, `ResponseStreamError`); the legacy event classes (`SAEvent`, `StartDocumentEvent`, `EndDocumentEvent`, `ErrorEvent`, `CommentEvent`) are deprecated since v2.2.0 |
| [`@simple-api-stream/json`](./packages/json) | [![npm](https://img.shields.io/npm/v/@simple-api-stream/json)](https://www.npmjs.com/package/@simple-api-stream/json) | Streaming JSON (SAJ) parser, object materializer, serializer, imperative builder, and Fetch `Response` helper (`parseResponse`) |
| [`@simple-api-stream/xml`](./packages/xml) | [![npm](https://img.shields.io/npm/v/@simple-api-stream/xml)](https://www.npmjs.com/package/@simple-api-stream/xml) | Streaming XML (SAX) parser, AST/DOM converters, serializer, imperative builder, Fetch `Response` helper (`parseResponse`), and optional SAJ bridge (`@simple-api-stream/xml/json`) |
| [`@simple-api-stream/csv`](./packages/csv) | [![npm](https://img.shields.io/npm/v/@simple-api-stream/csv)](https://www.npmjs.com/package/@simple-api-stream/csv) | Streaming CSV (SAC) parser, row object converters, serializer, imperative builder, Fetch `Response` helper (`parseResponse`), and optional SAJ bridge (`@simple-api-stream/csv/json`) |
| [`@simple-api-stream/toml`](./packages/toml) | [![npm](https://img.shields.io/npm/v/@simple-api-stream/toml)](https://www.npmjs.com/package/@simple-api-stream/toml) | Streaming TOML (SAT) parser, object converters, serializer, imperative builder, Fetch `Response` helper (`parseResponse`), and optional SAJ bridge (`@simple-api-stream/toml/json`) |
| [`@simple-api-stream/ini`](./packages/ini) | [![npm](https://img.shields.io/npm/v/@simple-api-stream/ini)](https://www.npmjs.com/package/@simple-api-stream/ini) | Streaming INI (SAI) parser, object converters, serializer, imperative builder, Fetch `Response` helper (`parseResponse`), and optional SAT/SAJ bridges (`@simple-api-stream/ini/toml`, `@simple-api-stream/ini/json`) |
| [`@simple-api-stream/yaml`](./packages/yaml) | [![npm](https://img.shields.io/npm/v/@simple-api-stream/yaml)](https://www.npmjs.com/package/@simple-api-stream/yaml) | Streaming YAML 1.2 (SAY) parser, object converters (with anchors/aliases & merge keys), serializer, imperative builder, Fetch `Response` helper (`parseResponse`), and optional SAJ bridge (`@simple-api-stream/yaml/json`) |
| [`@simple-api-stream/sse`](./packages/sse) | [![npm](https://img.shields.io/npm/v/@simple-api-stream/sse)](https://www.npmjs.com/package/@simple-api-stream/sse) | Streaming Server-Sent Events (`text/event-stream`) parser, `SSEMessage` object converters, serializer, callback sink, imperative builder, Fetch `Response` helper (`parseResponse`), and optional SAJ bridge (`@simple-api-stream/sse/json`) |
| [`@simple-api-stream/cbor`](./packages/cbor) | [![npm](https://img.shields.io/npm/v/@simple-api-stream/cbor)](https://www.npmjs.com/package/@simple-api-stream/cbor) | Streaming CBOR / CBOR-seq (SACB, RFC 8949 / RFC 8742) binary parser, object converters (with Date/BigInt tags & Map support), serializer, imperative builder, Fetch `Response` helper (`parseResponse`), and optional SAJ bridge (`@simple-api-stream/cbor/json`) |
| [`@simple-api-stream/msgpack`](./packages/msgpack) | [![npm](https://img.shields.io/npm/v/@simple-api-stream/msgpack)](https://www.npmjs.com/package/@simple-api-stream/msgpack) | Streaming MessagePack (SAMP) binary parser, object converters (with Timestamp ext & Map support), serializer, imperative builder, Fetch `Response` helper (`parseResponse`), and optional SAJ bridge (`@simple-api-stream/msgpack/json`) |
| [`@simple-api-stream/multipart`](./packages/multipart) | [![npm](https://img.shields.io/npm/v/@simple-api-stream/multipart)](https://www.npmjs.com/package/@simple-api-stream/multipart) | Streaming multipart (RFC 2046 / RFC 7578) binary parser with pull-driven per-part `ReadableStream` bodies, `EventToResponse` / `ResponseToEvent` converters, `await using` (`AsyncDisposable`) support, serializer, imperative builder, and Fetch `Response`/`Request` helper (`parseResponse`) |
| [`@simple-api-stream/bson`](./packages/bson) | [![npm](https://img.shields.io/npm/v/@simple-api-stream/bson)](https://www.npmjs.com/package/@simple-api-stream/bson) | Streaming BSON 1.1 (SAB) binary parser (with `multiple: true` for `.bson` dumps), object converters (with `BSONObjectId`, `BSONDecimal128`, `BSONBinary`, `BSONTimestamp`, etc.), serializer, imperative builder, Fetch `Response` helper (`parseResponse`), and optional Extended JSON v2 bridge (`@simple-api-stream/bson/json`) |
| [`@simple-api-stream/protobuf`](./packages/protobuf) | [![npm](https://img.shields.io/npm/v/@simple-api-stream/protobuf)](https://www.npmjs.com/package/@simple-api-stream/protobuf) | Streaming Protocol Buffers wire-format (SAPB) binary parser (with `delimited: true` for varint length-prefixed streams), schema-less wire object converters, serializer, imperative builder, wire helpers (ZigZag, fixed32/64, packed), and Fetch `Response` helper (`parseResponse`) |
| [`@simple-api-stream/urlencoded`](./packages/urlencoded) | [![npm](https://img.shields.io/npm/v/@simple-api-stream/urlencoded)](https://www.npmjs.com/package/@simple-api-stream/urlencoded) | Streaming `application/x-www-form-urlencoded` (SAU) binary & text parsers (WHATWG URL Standard compliant, with `maxEntries`/`maxKeyBytes`/`maxValueBytes`, `strict`, `encoding`, `stripLeadingQuestionMark`), `[key, value]` / `URLSearchParams` / object converters, serializers, imperative builder, Fetch `Response`/`Request` helper (`parseResponse`), and optional SAJ bridge (`@simple-api-stream/urlencoded/json`) |
| [`@simple-api-stream/tar`](./packages/tar) | [![npm](https://img.shields.io/npm/v/@simple-api-stream/tar)](https://www.npmjs.com/package/@simple-api-stream/tar) | Streaming TAR (POSIX USTAR / PAX / GNU) binary parser & serializer with pull-driven per-entry `ReadableStream` bodies, `await using` (`AsyncDisposable`) cleanup, `TarEntry` / buffered converters, imperative builder, `normalizeTarPath` path-traversal guard, and Fetch `Response`/`Request` helper (`parseResponse`) with automatic `.tar.gz` (`.tgz`) gzip decompression |

All packages are published under the [@simple-api-stream](https://www.npmjs.com/org/simple-api-stream) npm organization.

---

## 🧭 Overview

Every format package shares the same format-agnostic streaming API:

- **`TextToEventTransformStream` / `BinaryToEventTransformStream`** — parses text or binary chunks into a stream of `StreamEvent` objects.
- **`EventToTextTransformStream` / `EventToBinaryTransformStream`** — serializes `StreamEvent` objects back into text or binary.
- **`EventToObjectTransformStream` / `ObjectToEventTransformStream`** — converts between events and JavaScript values/objects (XML also provides `EventToDOMTransformStream` / `DOMToEventTransformStream` for DOM nodes).
- **`ResolveToEventReadableStream`** — an imperative builder (`ReadableStream`) that *resolves* `EventResolver` method calls (e.g. `stream.startMap()`, `stream.key("a")`) into event chunks.
- **`TextToEventWritableStream` / `BinaryToEventWritableStream`** — parses input and invokes callback hooks on an `EventHandler`.
- **`parseResponse`** — Fetch `Response` / `Request` (`ResponseLike`) helpers built on `@simple-api-stream/core`'s `responseToTextStream()` / `responseToByteStream()`.
- **Multi-format usage** — when combining multiple format packages in one file, use ESM namespace imports (e.g. `import * as json from "@simple-api-stream/json"; import * as yaml from "@simple-api-stream/yaml";`). Cross-format bridges under `./json` and `./toml` use explicit names like `YAMLEventToJSONEventTransformStream`.

```mermaid
flowchart LR
  subgraph JSON
    JT["JSON text"] -- TextToEventTransformStream --> SAJ["SAJ events"]
    OBJ["JS values"] -- ObjectToEventTransformStream --> SAJ
    RJ["ResolveToEventReadableStream (imperative)"] --> SAJ
    SAJ -- EventToObjectTransformStream --> OBJ2["JS values"]
    SAJ -- EventToTextTransformStream --> JT2["JSON text"]
    JT -- TextToEventWritableStream --> HJ["EventHandler callbacks"]
  end
  subgraph XML
    XT["XML text"] -- TextToEventTransformStream --> SAX["SAX events"]
    XOBJ["XMLNode AST"] -- ObjectToEventTransformStream --> SAX
    XDOM["DOMNodeLike"] -- DOMToEventTransformStream --> SAX
    RX["ResolveToEventReadableStream (imperative)"] --> SAX
    SAX -- EventToObjectTransformStream --> XOBJ2["XMLDocumentNode / T"]
    SAX -- EventToDOMTransformStream --> XDOM2["DOM Document / Fragment"]
    SAX -- XMLEventToJSONEventTransformStream --> SAJ
    SAJ -- JSONEventToXMLEventTransformStream --> SAX
    SAX -- EventToTextTransformStream --> XT2["XML text"]
    XT -- TextToEventWritableStream --> HX["EventHandler callbacks"]
  end
  subgraph CSV
    CT["CSV text"] -- TextToEventTransformStream --> SAC["SAC events"]
    COBJ["Row objects / iterables"] -- ObjectToEventTransformStream --> SAC
    RC["ResolveToEventReadableStream (imperative)"] --> SAC
    SAC -- EventToObjectTransformStream --> COBJ2["Row objects / T"]
    SAC -- CSVEventToJSONEventTransformStream --> SAJ
    SAJ -- JSONEventToCSVEventTransformStream --> SAC
    SAC -- EventToTextTransformStream --> CT2["CSV text"]
    CT -- TextToEventWritableStream --> HC["EventHandler callbacks"]
  end
  subgraph TOML
    TT["TOML text"] -- TextToEventTransformStream --> SAT["SAT events"]
    TOBJ0["JS objects"] -- ObjectToEventTransformStream --> SAT
    RT["ResolveToEventReadableStream (imperative)"] --> SAT
    SAT -- EventToObjectTransformStream --> TOBJ["JS objects"]
    SAT -- EventToTextTransformStream --> TT2["TOML text"]
    SAT -- TOMLEventToJSONEventTransformStream --> SAJ
    SAJ -- JSONEventToTOMLEventTransformStream --> SAT
    TT -- TextToEventWritableStream --> HT["EventHandler callbacks"]
  end
  subgraph INI
    IT["INI text"] -- TextToEventTransformStream --> SAI["SAI events"]
    IOBJ0["JS objects"] -- ObjectToEventTransformStream --> SAI
    RI["ResolveToEventReadableStream (imperative)"] --> SAI
    SAI -- EventToObjectTransformStream --> IOBJ["JS objects"]
    SAI -- EventToTextTransformStream --> IT2["INI text"]
    SAI -- INIEventToTOMLEventTransformStream --> SAT
    SAT -- TOMLEventToINIEventTransformStream --> SAI
    SAI -- INIEventToJSONEventTransformStream --> SAJ
    SAJ -- JSONEventToINIEventTransformStream --> SAI
    IT -- TextToEventWritableStream --> HI["EventHandler callbacks"]
  end
  subgraph YAML
    YT["YAML text"] -- TextToEventTransformStream --> SAY["SAY events"]
    YOBJ0["JS values"] -- ObjectToEventTransformStream --> SAY
    RY["ResolveToEventReadableStream (imperative)"] --> SAY
    SAY -- EventToObjectTransformStream --> YOBJ["JS values"]
    SAY -- EventToTextTransformStream --> YT2["YAML text"]
    SAY -- YAMLEventToJSONEventTransformStream --> SAJ
    SAJ -- JSONEventToYAMLEventTransformStream --> SAY
    YT -- TextToEventWritableStream --> HY["EventHandler callbacks"]
  end
  subgraph SSE
    ST["SSE text"] -- TextToEventTransformStream --> SSEEV["SSE events"]
    SOBJ0["SSEMessage"] -- ObjectToEventTransformStream --> SSEEV
    RSSE["ResolveToEventReadableStream (imperative)"] --> SSEEV
    SSEEV -- EventToObjectTransformStream --> SOBJ2["SSEMessage / T"]
    SSEEV -- SSEEventToJSONEventTransformStream --> SAJ
    SAJ -- JSONEventToSSEEventTransformStream --> SSEEV
    SSEEV -- EventToTextTransformStream --> ST2["SSE text"]
    ST -- TextToEventWritableStream --> HSSE["EventHandler callbacks"]
  end
  subgraph CBOR
    CB["CBOR binary"] -- BinaryToEventTransformStream --> SACB["SACB events"]
    COBJ0["JS values"] -- ObjectToEventTransformStream --> SACB
    RCB["ResolveToEventReadableStream (imperative)"] --> SACB
    SACB -- EventToObjectTransformStream --> COBJ2["JS values"]
    SACB -- EventToBinaryTransformStream --> CB2["CBOR binary"]
    SACB -- CBOREventToJSONEventTransformStream --> SAJ
    SAJ -- JSONEventToCBOREventTransformStream --> SACB
    CB -- BinaryToEventWritableStream --> HCB["EventHandler callbacks"]
  end
  subgraph MessagePack
    MP["MessagePack binary"] -- BinaryToEventTransformStream --> SAMP["SAMP events"]
    MPOBJ0["JS values"] -- ObjectToEventTransformStream --> SAMP
    RMP["ResolveToEventReadableStream (imperative)"] --> SAMP
    SAMP -- EventToObjectTransformStream --> MPOBJ2["JS values"]
    SAMP -- EventToBinaryTransformStream --> MP2["MessagePack binary"]
    SAMP -- MsgPackEventToJSONEventTransformStream --> SAJ
    SAJ -- JSONEventToMsgPackEventTransformStream --> SAMP
    MP -- BinaryToEventWritableStream --> HMP["EventHandler callbacks"]
  end
  subgraph Multipart
    MTB["Multipart binary"] -- BinaryToEventTransformStream --> MTE["Type 1 events (PartHeader + PartBody)"]
    MTR0["Response / Type 2"] -- ResponseToEventTransformStream --> MTE
    RMT["ResolveToEventReadableStream (imperative)"] --> MTE
    MTE -- EventToResponseTransformStream --> MTR["Type 2 events (PartResponse)"]
    MTE -- EventToBinaryTransformStream --> MTB2["Multipart binary"]
    MTR -- EventToBinaryTransformStream --> MTB2
    MTB -- BinaryToEventWritableStream --> HMT["EventHandler callbacks"]
  end
  subgraph BSON
    BB["BSON binary"] -- BinaryToEventTransformStream --> SAB["SAB events"]
    BOBJ0["JS objects"] -- ObjectToEventTransformStream --> SAB
    RB["ResolveToEventReadableStream (imperative)"] --> SAB
    SAB -- EventToObjectTransformStream --> BOBJ2["JS objects"]
    SAB -- EventToBinaryTransformStream --> BB2["BSON binary"]
    SAB -- BSONEventToJSONEventTransformStream --> SAJ
    SAJ -- JSONEventToBSONEventTransformStream --> SAB
    BB -- BinaryToEventWritableStream --> HB["EventHandler callbacks"]
  end
  subgraph Protobuf
    PB["Protobuf wire binary"] -- BinaryToEventTransformStream --> SAPB["SAPB events"]
    POBJ0["ProtobufMessage"] -- ObjectToEventTransformStream --> SAPB
    RPB["ResolveToEventReadableStream (imperative)"] --> SAPB
    SAPB -- EventToObjectTransformStream --> POBJ2["ProtobufMessage"]
    SAPB -- EventToBinaryTransformStream --> PB2["Protobuf wire binary"]
    PB -- BinaryToEventWritableStream --> HPB["EventHandler callbacks"]
  end
  subgraph URLEncoded
    UE["x-www-form-urlencoded binary / text"] -- BinaryToEventTransformStream / TextToEventTransformStream --> SAU["SAU events"]
    UEOBJ0["[key, value] tuples / URLSearchParams / Object"] -- ObjectToEventTransformStream --> SAU
    RUE["ResolveToEventReadableStream (imperative)"] --> SAU
    SAU -- EventToObjectTransformStream --> UEOBJ2["[key, value] tuples / URLSearchParams / Object"]
    SAU -- UrlEncodedEventToJSONEventTransformStream --> SAJ
    SAJ -- JSONEventToUrlEncodedEventTransformStream --> SAU
    SAU -- EventToBinaryTransformStream / EventToTextTransformStream --> UE2["x-www-form-urlencoded binary / text"]
    UE -- BinaryToEventWritableStream / TextToEventWritableStream --> HUE["EventHandler callbacks"]
  end
  subgraph TAR
    TB["TAR / TAR.GZ binary"] -- BinaryToEventTransformStream --> TAREV["TAR events (Entry + ReadableStream body)"]
    TOBJ0["TarEntryInput"] -- ObjectToEventTransformStream --> TAREV
    RTAR["ResolveToEventReadableStream (imperative)"] --> TAREV
    TAREV -- EventToObjectTransformStream --> TOBJ2["TarEntry / TarBufferedEntry"]
    TAREV -- EventToBinaryTransformStream --> TB2["TAR binary"]
    TB -- BinaryToEventWritableStream --> HTAR["EventHandler callbacks"]
  end
```

## ✨ Features

| Package | Export | Type | Input | Output |
|---------|--------|------|-------|--------|
| **`@simple-api-stream/json`** | [`TextToEventTransformStream`](./packages/json/src/TextToEventTransformStream.ts) | `TransformStream` | JSON text (`string` chunks) | [`StreamEvent`](./packages/json/src/event-interface/SAJEventInterface.ts) objects |
| | [`TextToEventWritableStream`](./packages/json/src/TextToEventWritableStream.ts) | `WritableStream` | JSON text (`string` chunks) | Calls an [`EventHandler`](./packages/json/src/interface/SAJHandler.ts) |
| | [`EventToObjectTransformStream<T>`](./packages/json/src/EventToObjectTransformStream.ts) | `TransformStream` | SAJ events | JavaScript values of type `T` |
| | [`ObjectToEventTransformStream<T>`](./packages/json/src/ObjectToEventTransformStream.ts) | `TransformStream` | JavaScript values (incl. iterables / async iterables) | SAJ events |
| | [`EventToTextTransformStream`](./packages/json/src/EventToTextTransformStream.ts) | `TransformStream` | SAJ events | JSON text |
| | [`ResolveToEventReadableStream`](./packages/json/src/ResolveToEventReadableStream.ts) | `ReadableStream` | Method calls ([`EventResolver`](./packages/json/src/interface/SAJResolver.ts)) | SAJ events |
| | [`parseResponse<T>`](./packages/json/src/parseResponse.ts) | Helper function | Fetch `Response` / `Request` (`ResponseLike`) | `ReadableStream<T>` (auto-detects NDJSON / JSONL / `json-seq`) |
| **`@simple-api-stream/xml`** | [`TextToEventTransformStream`](./packages/xml/src/TextToEventTransformStream.ts) | `TransformStream` | XML text (`string` chunks) | [`StreamEvent`](./packages/xml/src/event-interface/SAXEventInterface.ts) objects |
| | [`TextToEventWritableStream`](./packages/xml/src/TextToEventWritableStream.ts) | `WritableStream` | XML text (`string` chunks) | Calls an [`EventHandler`](./packages/xml/src/interface/SAXHandler.ts) |
| | [`EventToObjectTransformStream<T>`](./packages/xml/src/EventToObjectTransformStream.ts) | `TransformStream` | SAX events | Lightweight XML AST (`XMLDocumentNode`) or mapped `T` |
| | [`ObjectToEventTransformStream<T>`](./packages/xml/src/ObjectToEventTransformStream.ts) | `TransformStream` | Lightweight XML AST (`XMLNode`) or mapped `T` | SAX events |
| | [`EventToDOMTransformStream<T>`](./packages/xml/src/EventToDOMTransformStream.ts) | `TransformStream` | SAX events | DOM `Document` or `DocumentFragment` |
| | [`DOMToEventTransformStream`](./packages/xml/src/DOMToEventTransformStream.ts) | `TransformStream` | DOM-like nodes (`DOMNodeLike`) | SAX events |
| | [`EventToTextTransformStream`](./packages/xml/src/EventToTextTransformStream.ts) | `TransformStream` | SAX events | XML text |
| | [`ResolveToEventReadableStream`](./packages/xml/src/ResolveToEventReadableStream.ts) | `ReadableStream` | Method calls ([`EventResolver`](./packages/xml/src/interface/SAXResolver.ts)) | SAX events |
| | [`parseResponse<T>`](./packages/xml/src/parseResponse.ts) | Helper function | Fetch `Response` / `Request` (`ResponseLike`) | `ReadableStream<T>` (`XMLDocumentNode` or mapped `T`) |
| | [`XMLEventToJSONEventTransformStream`](./packages/xml/src/json/XMLEventToJSONEventTransformStream.ts) (`./json`) | `TransformStream` | SAX events | SAJ events (`XMLDocumentNode` AST JSON) |
| | [`JSONEventToXMLEventTransformStream`](./packages/xml/src/json/JSONEventToXMLEventTransformStream.ts) (`./json`) | `TransformStream` | SAJ events (`XMLNode` AST JSON) | SAX events |
| **`@simple-api-stream/csv`** | [`TextToEventTransformStream`](./packages/csv/src/TextToEventTransformStream.ts) | `TransformStream` | CSV text (`string` chunks) | [`StreamEvent`](./packages/csv/src/event-interface/SACEventInterface.ts) objects |
| | [`TextToEventWritableStream`](./packages/csv/src/TextToEventWritableStream.ts) | `WritableStream` | CSV text (`string` chunks) | Calls an [`EventHandler`](./packages/csv/src/interface/SACHandler.ts) |
| | [`EventToObjectTransformStream<T>`](./packages/csv/src/EventToObjectTransformStream.ts) | `TransformStream` | SAC events | JavaScript row objects / values of type `T` |
| | [`ObjectToEventTransformStream<T>`](./packages/csv/src/ObjectToEventTransformStream.ts) | `TransformStream` | JavaScript row objects / iterables | SAC events |
| | [`EventToTextTransformStream`](./packages/csv/src/EventToTextTransformStream.ts) | `TransformStream` | SAC events | CSV text |
| | [`ResolveToEventReadableStream`](./packages/csv/src/ResolveToEventReadableStream.ts) | `ReadableStream` | Method calls ([`EventResolver`](./packages/csv/src/interface/SACResolver.ts)) | SAC events |
| | [`parseResponse<T>`](./packages/csv/src/parseResponse.ts) | Helper function | Fetch `Response` / `Request` (`ResponseLike`) | `ReadableStream<T>` (auto-sets `delimiter: "\t"` for TSV) |
| | [`CSVEventToJSONEventTransformStream`](./packages/csv/src/json/CSVEventToJSONEventTransformStream.ts) (`./json`) | `TransformStream` | SAC events | SAJ events (JSON array / NDJSON) |
| | [`JSONEventToCSVEventTransformStream`](./packages/csv/src/json/JSONEventToCSVEventTransformStream.ts) (`./json`) | `TransformStream` | SAJ events | SAC events |
| **`@simple-api-stream/toml`** | [`TextToEventTransformStream`](./packages/toml/src/TextToEventTransformStream.ts) | `TransformStream` | TOML text (`string` chunks) | [`StreamEvent`](./packages/toml/src/event-interface/SATEventInterface.ts) objects |
| | [`TextToEventWritableStream`](./packages/toml/src/TextToEventWritableStream.ts) | `WritableStream` | TOML text (`string` chunks) | Calls an [`EventHandler`](./packages/toml/src/interface/SATHandler.ts) |
| | [`EventToObjectTransformStream<T>`](./packages/toml/src/EventToObjectTransformStream.ts) | `TransformStream` | SAT events | JavaScript objects of type `T` |
| | [`ObjectToEventTransformStream<T>`](./packages/toml/src/ObjectToEventTransformStream.ts) | `TransformStream` | JavaScript table objects | SAT events |
| | [`EventToTextTransformStream`](./packages/toml/src/EventToTextTransformStream.ts) | `TransformStream` | SAT events | TOML text |
| | [`ResolveToEventReadableStream`](./packages/toml/src/ResolveToEventReadableStream.ts) | `ReadableStream` | Method calls ([`EventResolver`](./packages/toml/src/interface/SATResolver.ts)) | SAT events |
| | [`parseResponse<T>`](./packages/toml/src/parseResponse.ts) | Helper function | Fetch `Response` / `Request` (`ResponseLike`) | `ReadableStream<T>` (TOML table objects) |
| | [`TOMLEventToJSONEventTransformStream`](./packages/toml/src/json/TOMLEventToJSONEventTransformStream.ts) (`./json`) | `TransformStream` | SAT events | SAJ events |
| | [`JSONEventToTOMLEventTransformStream`](./packages/toml/src/json/JSONEventToTOMLEventTransformStream.ts) (`./json`) | `TransformStream` | SAJ events | SAT events |
| **`@simple-api-stream/ini`** | [`TextToEventTransformStream`](./packages/ini/src/TextToEventTransformStream.ts) | `TransformStream` | INI text (`string` chunks) | [`StreamEvent`](./packages/ini/src/event-interface/SAIEventInterface.ts) objects |
| | [`TextToEventWritableStream`](./packages/ini/src/TextToEventWritableStream.ts) | `WritableStream` | INI text (`string` chunks) | Calls an [`EventHandler`](./packages/ini/src/interface/SAIHandler.ts) |
| | [`EventToObjectTransformStream<T>`](./packages/ini/src/EventToObjectTransformStream.ts) | `TransformStream` | SAI events | JavaScript objects of type `T` |
| | [`ObjectToEventTransformStream<T>`](./packages/ini/src/ObjectToEventTransformStream.ts) | `TransformStream` | JavaScript plain objects | SAI events |
| | [`EventToTextTransformStream`](./packages/ini/src/EventToTextTransformStream.ts) | `TransformStream` | SAI events | INI text |
| | [`ResolveToEventReadableStream`](./packages/ini/src/ResolveToEventReadableStream.ts) | `ReadableStream` | Method calls ([`EventResolver`](./packages/ini/src/interface/SAIResolver.ts)) | SAI events |
| | [`parseResponse<T>`](./packages/ini/src/parseResponse.ts) | Helper function | Fetch `Response` / `Request` (`ResponseLike`) | `ReadableStream<T>` (INI objects) |
| | [`INIEventToTOMLEventTransformStream`](./packages/ini/src/toml/INIEventToTOMLEventTransformStream.ts) (`./toml`) | `TransformStream` | SAI events | SAT events (O(1) streaming) |
| | [`TOMLEventToINIEventTransformStream`](./packages/ini/src/toml/TOMLEventToINIEventTransformStream.ts) (`./toml`) | `TransformStream` | SAT events | SAI events |
| | [`INIEventToJSONEventTransformStream`](./packages/ini/src/json/INIEventToJSONEventTransformStream.ts) (`./json`) | `TransformStream` | SAI events | SAJ events |
| | [`JSONEventToINIEventTransformStream`](./packages/ini/src/json/JSONEventToINIEventTransformStream.ts) (`./json`) | `TransformStream` | SAJ events | SAI events |
| **`@simple-api-stream/yaml`** | [`TextToEventTransformStream`](./packages/yaml/src/TextToEventTransformStream.ts) | `TransformStream` | YAML text (`string` chunks) | [`StreamEvent`](./packages/yaml/src/event-interface/SAYEventInterface.ts) objects |
| | [`TextToEventWritableStream`](./packages/yaml/src/TextToEventWritableStream.ts) | `WritableStream` | YAML text (`string` chunks) | Calls an [`EventHandler`](./packages/yaml/src/interface/SAYHandler.ts) |
| | [`EventToObjectTransformStream<T>`](./packages/yaml/src/EventToObjectTransformStream.ts) | `TransformStream` | SAY events | JavaScript values of type `T` (resolves anchors/aliases & merge keys) |
| | [`ObjectToEventTransformStream<T>`](./packages/yaml/src/ObjectToEventTransformStream.ts) | `TransformStream` | JavaScript values | SAY events (optional auto-anchors) |
| | [`EventToTextTransformStream`](./packages/yaml/src/EventToTextTransformStream.ts) | `TransformStream` | SAY events | YAML text |
| | [`ResolveToEventReadableStream`](./packages/yaml/src/ResolveToEventReadableStream.ts) | `ReadableStream` | Method calls ([`EventResolver`](./packages/yaml/src/interface/SAYResolver.ts)) | SAY events |
| | [`parseResponse<T>`](./packages/yaml/src/parseResponse.ts) | Helper function | Fetch `Response` / `Request` (`ResponseLike`) | `ReadableStream<T>` (YAML values) |
| | [`YAMLEventToJSONEventTransformStream`](./packages/yaml/src/json/YAMLEventToJSONEventTransformStream.ts) (`./json`) | `TransformStream` | SAY events | SAJ events |
| | [`JSONEventToYAMLEventTransformStream`](./packages/yaml/src/json/JSONEventToYAMLEventTransformStream.ts) (`./json`) | `TransformStream` | SAJ events | SAY events (O(1) streaming) |
| **`@simple-api-stream/sse`** | [`TextToEventTransformStream`](./packages/sse/src/TextToEventTransformStream.ts) | `TransformStream` | SSE text (`string` chunks) | [`StreamEvent`](./packages/sse/src/event-interface/SSEEventInterface.ts) objects |
| | [`TextToEventWritableStream`](./packages/sse/src/TextToEventWritableStream.ts) | `WritableStream` | SSE text (`string` chunks) | Calls an [`EventHandler`](./packages/sse/src/interface/index.ts) |
| | [`EventToTextTransformStream`](./packages/sse/src/EventToTextTransformStream.ts) | `TransformStream` | [`StreamEvent`](./packages/sse/src/event-interface/SSEEventInterface.ts) objects | SSE text (`text/event-stream`) |
| | [`EventToObjectTransformStream<T>`](./packages/sse/src/EventToObjectTransformStream.ts) | `TransformStream` | SSE events | `SSEMessage` objects or mapped `T` |
| | [`ObjectToEventTransformStream<T>`](./packages/sse/src/ObjectToEventTransformStream.ts) | `TransformStream` | `SSEMessage` objects (or mapped `T`) | SSE events |
| | [`ResolveToEventReadableStream`](./packages/sse/src/ResolveToEventReadableStream.ts) | `ReadableStream` | Method calls ([`EventResolver`](./packages/sse/src/interface/index.ts)) | SSE events |
| | [`parseResponse<T>`](./packages/sse/src/parseResponse.ts) | Helper function | Fetch `Response` / `Request` (`ResponseLike`) | `ReadableStream<T>` (`SSEMessage` or mapped `T`) |
| | [`SSEEventToJSONEventTransformStream`](./packages/sse/src/json/SSEEventToJSONEventTransformStream.ts) (`./json`) | `TransformStream` | SSE events | SAJ events (`mode: "payload"` JSON data or `"message"` objects) |
| | [`JSONEventToSSEEventTransformStream`](./packages/sse/src/json/JSONEventToSSEEventTransformStream.ts) (`./json`) | `TransformStream` | SAJ events | SSE events (`mode: "payload"` or `"message"`) |
| **`@simple-api-stream/cbor`** | [`BinaryToEventTransformStream`](./packages/cbor/src/BinaryToEventTransformStream.ts) | `TransformStream` | CBOR binary (`Uint8Array` chunks) | [`StreamEvent`](./packages/cbor/src/event-interface/SACBEventInterface.ts) objects |
| | [`BinaryToEventWritableStream`](./packages/cbor/src/BinaryToEventWritableStream.ts) | `WritableStream` | CBOR binary (`Uint8Array` chunks) | Calls an [`EventHandler`](./packages/cbor/src/interface/SACBHandler.ts) |
| | [`EventToObjectTransformStream<T>`](./packages/cbor/src/EventToObjectTransformStream.ts) | `TransformStream` | SACB events | JavaScript values of type `T` (Tags 0–3, `Map` / plain object) |
| | [`ObjectToEventTransformStream<T>`](./packages/cbor/src/ObjectToEventTransformStream.ts) | `TransformStream` | JavaScript values | SACB events |
| | [`EventToBinaryTransformStream`](./packages/cbor/src/EventToBinaryTransformStream.ts) | `TransformStream` | SACB events | CBOR binary (`Uint8Array`) |
| | [`ResolveToEventReadableStream`](./packages/cbor/src/ResolveToEventReadableStream.ts) | `ReadableStream` | Method calls ([`EventResolver`](./packages/cbor/src/interface/SACBResolver.ts)) | SACB events |
| | [`parseResponse<T>`](./packages/cbor/src/parseResponse.ts) | Helper function | Fetch `Response` / `Request` (`ResponseLike`) | `ReadableStream<T>` (auto-detects `application/cbor-seq`) |
| | [`CBOREventToJSONEventTransformStream`](./packages/cbor/src/json/CBOREventToJSONEventTransformStream.ts) (`./json`) | `TransformStream` | SACB events | SAJ events (O(depth) streaming) |
| | [`JSONEventToCBOREventTransformStream`](./packages/cbor/src/json/JSONEventToCBOREventTransformStream.ts) (`./json`) | `TransformStream` | SAJ events | SACB events (O(1) streaming) |
| **`@simple-api-stream/msgpack`** | [`BinaryToEventTransformStream`](./packages/msgpack/src/BinaryToEventTransformStream.ts) | `TransformStream` | MessagePack binary (`Uint8Array` chunks) | [`StreamEvent`](./packages/msgpack/src/event-interface/SAMPEventInterface.ts) objects |
| | [`BinaryToEventWritableStream`](./packages/msgpack/src/BinaryToEventWritableStream.ts) | `WritableStream` | MessagePack binary (`Uint8Array` chunks) | Calls an [`EventHandler`](./packages/msgpack/src/interface/SAMPHandler.ts) |
| | [`EventToObjectTransformStream<T>`](./packages/msgpack/src/EventToObjectTransformStream.ts) | `TransformStream` | SAMP events | JavaScript values of type `T` (Timestamp ext, `Map` / plain object) |
| | [`ObjectToEventTransformStream<T>`](./packages/msgpack/src/ObjectToEventTransformStream.ts) | `TransformStream` | JavaScript values | SAMP events |
| | [`EventToBinaryTransformStream`](./packages/msgpack/src/EventToBinaryTransformStream.ts) | `TransformStream` | SAMP events | MessagePack binary (`Uint8Array`) |
| | [`ResolveToEventReadableStream`](./packages/msgpack/src/ResolveToEventReadableStream.ts) | `ReadableStream` | Method calls ([`EventResolver`](./packages/msgpack/src/interface/SAMPResolver.ts)) | SAMP events |
| | [`parseResponse<T>`](./packages/msgpack/src/parseResponse.ts) | Helper function | Fetch `Response` / `Request` (`ResponseLike`) | `ReadableStream<T>` (MessagePack values) |
| | [`MsgPackEventToJSONEventTransformStream`](./packages/msgpack/src/json/MsgPackEventToJSONEventTransformStream.ts) (`./json`) | `TransformStream` | SAMP events | SAJ events (O(depth) streaming) |
| | [`JSONEventToMsgPackEventTransformStream`](./packages/msgpack/src/json/JSONEventToMsgPackEventTransformStream.ts) (`./json`) | `TransformStream` | SAJ events | SAMP events (O(1) streaming) |
| **`@simple-api-stream/multipart`** | [`BinaryToEventTransformStream`](./packages/multipart/src/BinaryToEventTransformStream.ts) | `TransformStream` | Multipart binary (`Uint8Array` chunks) | Type 1 [`StreamEvent`](./packages/multipart/src/event-interface/index.ts) (`PartHeader` + `PartBody` `ReadableStream`, `AsyncDisposable`) |
| | [`BinaryToEventWritableStream`](./packages/multipart/src/BinaryToEventWritableStream.ts) | `WritableStream` | Multipart binary (`Uint8Array` chunks) | Calls an [`EventHandler`](./packages/multipart/src/interface/index.ts) (auto-disposes `PartBody`) |
| | [`EventToResponseTransformStream`](./packages/multipart/src/EventToResponseTransformStream.ts) | `TransformStream` | Type 1 multipart events | Type 2 [`ResponseStreamEvent`](./packages/multipart/src/event-interface/index.ts) (`PartResponse` wrapping Fetch `Response`) |
| | [`ResponseToEventTransformStream`](./packages/multipart/src/ResponseToEventTransformStream.ts) | `TransformStream` | Type 2 events or plain Fetch `Response` | Type 1 multipart events |
| | [`EventToBinaryTransformStream`](./packages/multipart/src/EventToBinaryTransformStream.ts) | `TransformStream` | Type 1 or Type 2 multipart events | Multipart binary (`Uint8Array`) |
| | [`ResolveToEventReadableStream`](./packages/multipart/src/ResolveToEventReadableStream.ts) | `ReadableStream` | Method calls ([`EventResolver`](./packages/multipart/src/interface/index.ts)) | Type 1 multipart events |
| | [`parseResponse`](./packages/multipart/src/parseResponse.ts) | Helper function | Fetch `Response` / `Request` (`ResponseLike`) | `ReadableStream<PartResponseEvent>` (`await using` supported) |
| **`@simple-api-stream/bson`** | [`BinaryToEventTransformStream`](./packages/bson/src/BinaryToEventTransformStream.ts) | `TransformStream` | BSON binary (`Uint8Array` chunks) | [`StreamEvent`](./packages/bson/src/event-interface/index.ts) objects |
| | [`BinaryToEventWritableStream`](./packages/bson/src/BinaryToEventWritableStream.ts) | `WritableStream` | BSON binary (`Uint8Array` chunks) | Calls an [`EventHandler`](./packages/bson/src/interface/index.ts) |
| | [`EventToObjectTransformStream<T>`](./packages/bson/src/EventToObjectTransformStream.ts) | `TransformStream` | SAB events | JavaScript objects of type `T` (with BSON wrapper types) |
| | [`ObjectToEventTransformStream<T>`](./packages/bson/src/ObjectToEventTransformStream.ts) | `TransformStream` | JavaScript objects | SAB events |
| | [`EventToBinaryTransformStream`](./packages/bson/src/EventToBinaryTransformStream.ts) | `TransformStream` | SAB events | BSON 1.1 binary (`Uint8Array`) |
| | [`ResolveToEventReadableStream`](./packages/bson/src/ResolveToEventReadableStream.ts) | `ReadableStream` | Method calls ([`EventResolver`](./packages/bson/src/interface/index.ts)) | SAB events |
| | [`parseResponse<T>`](./packages/bson/src/parseResponse.ts) | Helper function | Fetch `Response` / `Request` (`ResponseLike`) | `ReadableStream<T>` (supports `multiple: true` for `.bson` dumps) |
| | [`BSONEventToJSONEventTransformStream`](./packages/bson/src/json/index.ts) (`./json`) | `TransformStream` | SAB events | SAJ events (MongoDB Extended JSON v2: `relaxed` / `canonical`) |
| | [`JSONEventToBSONEventTransformStream`](./packages/bson/src/json/index.ts) (`./json`) | `TransformStream` | SAJ events | SAB events (O(1) streaming) |
| **`@simple-api-stream/protobuf`** | [`BinaryToEventTransformStream`](./packages/protobuf/src/BinaryToEventTransformStream.ts) | `TransformStream` | Protobuf wire binary (`Uint8Array` chunks) | [`StreamEvent`](./packages/protobuf/src/event-interface/index.ts) objects |
| | [`BinaryToEventWritableStream`](./packages/protobuf/src/BinaryToEventWritableStream.ts) | `WritableStream` | Protobuf wire binary (`Uint8Array` chunks) | Calls an [`EventHandler`](./packages/protobuf/src/interface/index.ts) |
| | [`EventToObjectTransformStream<T>`](./packages/protobuf/src/EventToObjectTransformStream.ts) | `TransformStream` | SAPB events | `ProtobufMessage` (`{ fields: ProtobufField[] }`) |
| | [`ObjectToEventTransformStream<T>`](./packages/protobuf/src/ObjectToEventTransformStream.ts) | `TransformStream` | `ProtobufMessage` objects | SAPB events |
| | [`EventToBinaryTransformStream`](./packages/protobuf/src/EventToBinaryTransformStream.ts) | `TransformStream` | SAPB events | Protobuf wire binary (`Uint8Array`, optional `delimited: true`) |
| | [`ResolveToEventReadableStream`](./packages/protobuf/src/ResolveToEventReadableStream.ts) | `ReadableStream` | Method calls ([`EventResolver`](./packages/protobuf/src/interface/index.ts)) | SAPB events |
| | [`parseResponse<T>`](./packages/protobuf/src/parseResponse.ts) | Helper function | Fetch `Response` / `Request` (`ResponseLike`) | `ReadableStream<T>` (`ProtobufMessage`, optional `delimited: true`) |
| **`@simple-api-stream/urlencoded`** | [`BinaryToEventTransformStream`](./packages/urlencoded/src/BinaryToEventTransformStream.ts) / [`TextToEventTransformStream`](./packages/urlencoded/src/TextToEventTransformStream.ts) | `TransformStream` | `x-www-form-urlencoded` binary (`Uint8Array`) or text (`string`) | [`StreamEvent`](./packages/urlencoded/src/event-interface/index.ts) objects |
| | [`BinaryToEventWritableStream`](./packages/urlencoded/src/BinaryToEventWritableStream.ts) / [`TextToEventWritableStream`](./packages/urlencoded/src/TextToEventWritableStream.ts) | `WritableStream` | `x-www-form-urlencoded` binary (`Uint8Array`) or text (`string`) | Calls an [`EventHandler`](./packages/urlencoded/src/interface/index.ts) |
| | [`EventToObjectTransformStream<T>`](./packages/urlencoded/src/EventToObjectTransformStream.ts) | `TransformStream` | SAU events | `[string, string]` tuples (default), `URLSearchParams`, or plain objects (`mode`) |
| | [`ObjectToEventTransformStream<T>`](./packages/urlencoded/src/ObjectToEventTransformStream.ts) | `TransformStream` | `[key, value]` tuples (default), `URLSearchParams`, or plain objects (`mode`) | SAU events |
| | [`EventToBinaryTransformStream`](./packages/urlencoded/src/EventToBinaryTransformStream.ts) / [`EventToTextTransformStream`](./packages/urlencoded/src/EventToTextTransformStream.ts) | `TransformStream` | SAU events | `x-www-form-urlencoded` binary (`Uint8Array`) or text (`string`) |
| | [`ResolveToEventReadableStream`](./packages/urlencoded/src/ResolveToEventReadableStream.ts) | `ReadableStream` | Method calls ([`EventResolver`](./packages/urlencoded/src/interface/index.ts)) | SAU events |
| | [`parseResponse<T>`](./packages/urlencoded/src/parseResponse.ts) | Helper function | Fetch `Response` / `Request` (`ResponseLike`) | `ReadableStream<T>` (`[string, string]` tuples or mapped `T`) |
| | [`UrlEncodedEventToJSONEventTransformStream`](./packages/urlencoded/src/json/UrlEncodedEventToJSONEventTransformStream.ts) (`./json`) | `TransformStream` | SAU events | SAJ events (`mode: "object"` or O(1) `"entries"` tuple array) |
| | [`JSONEventToUrlEncodedEventTransformStream`](./packages/urlencoded/src/json/JSONEventToUrlEncodedEventTransformStream.ts) (`./json`) | `TransformStream` | SAJ events | SAU events (`mode: "object"` or `"entries"`) |
| **`@simple-api-stream/tar`** | [`BinaryToEventTransformStream`](./packages/tar/src/BinaryToEventTransformStream.ts) | `TransformStream` | TAR binary (`Uint8Array` chunks) | [`StreamEvent`](./packages/tar/src/event-interface/index.ts) (`Entry` with pull-driven `ReadableStream` body, `AsyncDisposable`) |
| | [`BinaryToEventWritableStream`](./packages/tar/src/BinaryToEventWritableStream.ts) | `WritableStream` | TAR binary (`Uint8Array` chunks) | Calls an [`EventHandler`](./packages/tar/src/interface/index.ts) (auto-disposes unread bodies) |
| | [`EventToObjectTransformStream<T>`](./packages/tar/src/EventToObjectTransformStream.ts) | `TransformStream` | TAR events | Streaming `TarEntry` (`.bytes()`/`.text()`/`.json()`, `AsyncDisposable`) or `TarBufferedEntry` (`mode: "buffered"`) |
| | [`ObjectToEventTransformStream`](./packages/tar/src/ObjectToEventTransformStream.ts) | `TransformStream` | `TarEntryInput` (`string`, `Uint8Array`, or `ReadableStream` with `size`) | TAR events |
| | [`EventToBinaryTransformStream`](./packages/tar/src/EventToBinaryTransformStream.ts) | `TransformStream` | TAR events | 512-byte-aligned TAR binary (`Uint8Array`, auto PAX headers) |
| | [`ResolveToEventReadableStream`](./packages/tar/src/ResolveToEventReadableStream.ts) | `ReadableStream` | Method calls ([`EventResolver`](./packages/tar/src/interface/index.ts): `.file()`, `.directory()`, `.symlink()`) | TAR events |
| | [`parseResponse<T>`](./packages/tar/src/parseResponse.ts) | Helper function | Fetch `Response` / `Request` (`ResponseLike`) | `ReadableStream<T>` (`TarEntry` / `TarBufferedEntry`, auto-decompresses `.tar.gz` / `.tgz`) |

---

## 🚀 Installation

```bash
# Install JSON streaming utilities
npm install @simple-api-stream/json

# Install XML streaming utilities
npm install @simple-api-stream/xml

# Install CSV streaming utilities
npm install @simple-api-stream/csv

# Install TOML streaming utilities
npm install @simple-api-stream/toml

# Install INI streaming utilities
npm install @simple-api-stream/ini

# Install YAML streaming utilities
npm install @simple-api-stream/yaml

# Install Server-Sent Events (SSE) streaming utilities
npm install @simple-api-stream/sse

# Install CBOR / CBOR-seq streaming utilities
npm install @simple-api-stream/cbor

# Install MessagePack streaming utilities
npm install @simple-api-stream/msgpack

# Install Multipart (multipart/form-data, multipart/mixed, ...) streaming utilities
npm install @simple-api-stream/multipart

# Install BSON 1.1 streaming utilities
npm install @simple-api-stream/bson

# Install Protobuf wire-format streaming utilities
npm install @simple-api-stream/protobuf

# Install URL-encoded (application/x-www-form-urlencoded) streaming utilities
npm install @simple-api-stream/urlencoded

# Install TAR / TAR.GZ streaming utilities
npm install @simple-api-stream/tar
```

> `@simple-api-stream/core` is listed under `dependencies` of each format package and is installed automatically — you only need to install `@simple-api-stream/core` directly if you are building a custom format parser or importing the shared base event classes directly.

### Requirements

- **Runtime (`engines`)**: Node.js **>= 24** (see `engines` in `package.json`), or any runtime that supports Web Streams and async iteration of `ReadableStream`.
- **Module format**: ESM-only builds. In CommonJS projects, packages can also be loaded via `require()` using Node.js's `require(esm)` (enabled by default since Node.js 22.12).

```ts
// ESM
import { TextToEventTransformStream } from "@simple-api-stream/json";
// CommonJS
const { TextToEventTransformStream } = require("@simple-api-stream/json");
```

---

## 📦 Usage

### JSON text → JavaScript objects

```ts
import {
  TextToEventTransformStream,
  EventToObjectTransformStream,
} from "@simple-api-stream/json";

const response = await fetch("https://example.com/data.json");

const objects = response.body!
  .pipeThrough(new TextDecoderStream())
  .pipeThrough(new TextToEventTransformStream())
  .pipeThrough(new EventToObjectTransformStream<MyType>());

for await (const obj of objects) {
  console.log("Parsed object:", obj);
}
```

### Multiple JSON documents (e.g. JSON Lines / NDJSON)

```ts
const objects = textStream
  .pipeThrough(new TextToEventTransformStream({ multiple: true }))
  .pipeThrough(new EventToObjectTransformStream({ multiple: true }));
```

### JSON text → handler callbacks

```ts
import { TextToEventWritableStream } from "@simple-api-stream/json";

await textStream.pipeTo(new TextToEventWritableStream({
  onKey: ({ key }) => console.log("key:", key),
  onValue: ({ type, value }) => console.log("value:", type, value),
  onError: (err) => console.error(err),
}));
```

All handler methods are optional.

### JavaScript values → SAJ events

```ts
import { ObjectToEventTransformStream } from "@simple-api-stream/json";

const events = ReadableStream.from([{ a: [1, null] }])
  .pipeThrough(new ObjectToEventTransformStream());
```

Arrays, plain objects, primitives, `null`, objects with `toJSON()` (such as `Date`), iterables (such as `Set` and generators), and async iterables (serialized as arrays) are supported. How unsupported values (`undefined`, `NaN`, `Infinity`, functions, `bigint`, symbols, …) are handled is controlled by the `unSupported` option.

### Building SAJ events imperatively

```ts
import { ResolveToEventReadableStream } from "@simple-api-stream/json";

const stream = new ResolveToEventReadableStream();
stream.startMap();
stream.key("name");
stream.value("string", "Alice");
stream.endMap();
stream.close(); // or use `using stream = new ResolveToEventReadableStream()`

const events = await Array.fromAsync(stream);
```

### XML text → SAX events

```ts
import { TextToEventTransformStream } from "@simple-api-stream/xml";

const events = xmlTextStream.pipeThrough(new TextToEventTransformStream());

for await (const event of events) {
  if (event.name === "startElement")
    console.log(event.tagName, event.attrs);
}
```

### XML text → handler callbacks

```ts
import { TextToEventWritableStream } from "@simple-api-stream/xml";

await xmlTextStream.pipeTo(new TextToEventWritableStream({
  onStartElement: ({ tagName, attrs }) => console.log("start", tagName, attrs),
  onText: ({ text }) => console.log("text", text),
  onEndElement: ({ tagName }) => console.log("end", tagName),
  onError: (err) => console.error(err),
}));
```

### Building XML imperatively

```ts
import { ResolveToEventReadableStream, EventToTextTransformStream } from "@simple-api-stream/xml";

const stream = new ResolveToEventReadableStream();
const xmlText = stream.pipeThrough(new EventToTextTransformStream({ summarize: true }));

stream.startDocument();
stream.processingInstruction({ target: "xml", version: "1.0", encoding: "UTF-8" });
stream.startElement("a", { href: "https://example.com" });
stream.text("Hello & welcome");
stream.endElement("a");
stream.endDocument();
stream.close();

console.log((await Array.fromAsync(xmlText)).join(""));
// <?xml version="1.0" encoding="UTF-8" ?><a href="https://example.com">Hello &amp; welcome</a>
```

### XML text → AST / DOM → XML text

```ts
import {
  TextToEventTransformStream,
  EventToObjectTransformStream,
  ObjectToEventTransformStream,
  EventToDOMTransformStream,
  DOMToEventTransformStream,
  EventToTextTransformStream,
} from "@simple-api-stream/xml";

const docs = xmlTextStream
  .pipeThrough(new TextToEventTransformStream())
  .pipeThrough(new EventToObjectTransformStream());

// Round-trip AST back to XML text
const xmlOut = docs
  .pipeThrough(new ObjectToEventTransformStream())
  .pipeThrough(new EventToTextTransformStream({ summarize: "document" }));

// Or serialize a browser/jsdom/xmldom DOM node directly
const fromDom = domNodeStream
  .pipeThrough(new DOMToEventTransformStream({ selfClosingEmptyElements: true }))
  .pipeThrough(new EventToTextTransformStream({ summarize: "document" }));
```

### CSV text → SAC events

```ts
import { TextToEventTransformStream } from "@simple-api-stream/csv";

const events = csvTextStream.pipeThrough(new TextToEventTransformStream({ header: true }));

for await (const event of events) {
  if (event.name === "column")
    console.log(event.index, event.header, event.value);
}
```

### CSV text → handler callbacks

```ts
import { TextToEventWritableStream } from "@simple-api-stream/csv";

await csvTextStream.pipeTo(new TextToEventWritableStream({
  onColumn: ({ index, header, value }) => console.log(index, header, value),
  onError: (err) => console.error(err),
}, { header: true }));
```

### Building CSV imperatively

```ts
import { ResolveToEventReadableStream, EventToTextTransformStream } from "@simple-api-stream/csv";

const stream = new ResolveToEventReadableStream();
const csvText = stream.pipeThrough(new EventToTextTransformStream({ summarize: "row" }));

stream.startDocument();
stream.startHeaderRow();
stream.column("id");
stream.column("name");
stream.endHeaderRow();
stream.startRecordRow();
stream.column("1");
stream.column("Alice, Bob");
stream.endRecordRow();
stream.endDocument();
stream.close();

console.log((await Array.fromAsync(csvText)).join(""));
// id,name\r\n1,"Alice, Bob"\r\n
```

### CSV text → row objects → CSV text

```ts
import {
  TextToEventTransformStream,
  EventToObjectTransformStream,
  ObjectToEventTransformStream,
  EventToTextTransformStream,
} from "@simple-api-stream/csv";

const rows = csvTextStream
  .pipeThrough(new TextToEventTransformStream({ header: true }))
  .pipeThrough(new EventToObjectTransformStream({
    mapRow: ({ columns, skip }) => {
      if (columns[0]?.value === "") return skip;
      return { id: Number(columns[0]?.value), name: columns[1]?.value ?? "" };
    },
  }));

const csvOut = rows
  .pipeThrough(new ObjectToEventTransformStream({ header: ["id", "name"] }))
  .pipeThrough(new EventToTextTransformStream({ summarize: "row" }));
```

### Fetch `Response` helpers

Each format package provides a `parseResponse(response, options?)` helper built on `@simple-api-stream/core`'s `responseToTextStream()` / `responseToByteStream()`. They validate the `Content-Type` header by default (`checkContentType: false` to disable, or pass a `RegExp` / predicate), detect `charset` automatically for text formats, and return a `ReadableStream<T>` (which can be consumed with `for await` or piped further):

```ts
import * as json from "@simple-api-stream/json";
import * as xml from "@simple-api-stream/xml";
import * as csv from "@simple-api-stream/csv";
import * as toml from "@simple-api-stream/toml";
import * as ini from "@simple-api-stream/ini";
import * as yaml from "@simple-api-stream/yaml";
import * as sse from "@simple-api-stream/sse";
import * as cbor from "@simple-api-stream/cbor";
import * as msgpack from "@simple-api-stream/msgpack";

// JSON (auto-enables multiple for NDJSON / JSONL / application/json-seq)
for await (const item of json.parseResponse<MyType>(await fetch("/api/data.ndjson"))) {
  console.log(item);
}

// CSV (auto-sets delimiter: "\t" for text/tab-separated-values; infers T from mapRow)
for await (const row of csv.parseResponse(await fetch("/data.csv"), {
  parser: { header: true },
  object: { mapRow: ({ columns }) => ({ id: Number(columns[0]?.value), name: columns[1]?.value ?? "" }) },
})) {
  console.log(row.id, row.name);
}

// XML, TOML, INI, YAML, CBOR & MessagePack
const xmlDocs = xml.parseResponse(await fetch("/feed.xml"));
const tomlConfigs = toml.parseResponse(await fetch("/config.toml"), { checkOk: true });
const iniConfigs = ini.parseResponse(await fetch("/config.ini"));
const yamlDocs = yaml.parseResponse(await fetch("/config.yaml"));
const cborValues = cbor.parseResponse(await fetch("/data.cbor"));
const msgpackValues = msgpack.parseResponse(await fetch("/data.msgpack"));

// SSE (validates text/event-stream; supports mapMessage + skip)
for await (const msg of sse.parseResponse(await fetch("/events"), {
  mapMessage: (m, { skip }) => (m.data === "[DONE]" ? skip : JSON.parse(m.data)),
})) {
  console.log(msg);
}
```

### TOML text → JavaScript objects / JSON text

```ts
import { TextToEventTransformStream, EventToObjectTransformStream } from "@simple-api-stream/toml";
import { TOMLEventToJSONEventTransformStream } from "@simple-api-stream/toml/json";
import { EventToTextTransformStream } from "@simple-api-stream/json";

const objects = tomlTextStream
  .pipeThrough(new TextToEventTransformStream())
  .pipeThrough(new EventToObjectTransformStream());

const jsonText = tomlTextStream
  .pipeThrough(new TextToEventTransformStream())
  .pipeThrough(new TOMLEventToJSONEventTransformStream())
  .pipeThrough(new EventToTextTransformStream({ indent: 2 }));
```

### INI text ⇔ TOML text

```ts
import { TextToEventTransformStream } from "@simple-api-stream/ini";
import { INIEventToTOMLEventTransformStream } from "@simple-api-stream/ini/toml";
import { EventToTextTransformStream } from "@simple-api-stream/toml";

const tomlText = iniTextStream
  .pipeThrough(new TextToEventTransformStream({ comments: true }))
  .pipeThrough(new INIEventToTOMLEventTransformStream())
  .pipeThrough(new EventToTextTransformStream({ comments: true }));
```

### YAML text → JavaScript values / JSON text

```ts
import { TextToEventTransformStream, EventToObjectTransformStream } from "@simple-api-stream/yaml";
import { YAMLEventToJSONEventTransformStream } from "@simple-api-stream/yaml/json";
import { EventToTextTransformStream } from "@simple-api-stream/json";

const docs = yamlTextStream
  .pipeThrough(new TextToEventTransformStream())
  .pipeThrough(new EventToObjectTransformStream());

const yamlAsJson = yamlTextStream
  .pipeThrough(new TextToEventTransformStream())
  .pipeThrough(new YAMLEventToJSONEventTransformStream())
  .pipeThrough(new EventToTextTransformStream({ indent: 2 }));
```

### SSE text → events → SSE text

```ts
import {
  TextToEventTransformStream,
  EventToTextTransformStream,
} from "@simple-api-stream/sse";

const events = sseTextStream.pipeThrough(new TextToEventTransformStream({ comments: true }));

// Or transform and serialize back to text/event-stream
const sseOut = events.pipeThrough(new EventToTextTransformStream({ comments: true }));
```

---

## ⚙️ Options

### `TextToEventTransformStream(options?)`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `skipDocument` | `boolean` | `false` | Do not emit `startDocument` / `endDocument` events. |
| `multiple` | `boolean \| "json-seq"` | `false` | Accept multiple top-level JSON values in one stream (`true`), or parse RFC 7464 JSON text sequences (`"json-seq"`, `\x1E`-delimited). When `false`, a second value is an error. |
| `errorToEvent` | `boolean` | `false` | Only available when `multiple: "json-seq"`. Emit an `error` event on parse error and recover at the next `\x1E` / `EOF` (`endDocument` → `startDocument`) instead of failing the stream. |
| `allowComments` | `boolean` | `false` | Allow JSONC line (`//`) and block (`/* ... */`) comments and emit `comment` events. |
| `allowTrailingCommas` | `boolean` | `false` | Allow trailing commas in objects and arrays. |
| `onParseBefore` / `onParseAfter` / `onParseLoopBefore` / `onParseLoopAfter` | `(status) => void` | – | Debug hooks that receive the internal parser status. |

`TextToEventWritableStream(handler, options?)` accepts `{ skipDocument?: boolean }` combined with `{ multiple?: boolean, errorToEvent?: never } | { multiple: "json-seq", errorToEvent?: boolean }` as `options`, and `onErrorEvent` plus the same debug hooks in its `handler` object.

### `EventToObjectTransformStream(options?)`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `multiple` | `boolean` | `false` | Accept multiple top-level values. When `false`, events after the first completed value are an error. |

### `ObjectToEventTransformStream(options?)`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `makeDocument` | `boolean` | `true` | Wrap each written value in `startDocument` / `endDocument`. |
| `unSupported` | `"ignore" \| "error" \| "null" \| (arg: { value, skip }) => unknown` | `"ignore"` | How to handle values that cannot be represented in JSON. `"ignore"` drops them (and their key), `"error"` errors the stream, `"null"` replaces them with `null`. A function can return a replacement value or return `skip` to drop the value. |

### `EventToTextTransformStream(options?)`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `summarize` | `boolean \| "default" \| "normal" \| "document"` | `"default"` | Output granularity. `"default"` (`false`) emits one chunk per event, `"normal"` (`true`) emits one chunk per top-level JSON value, `"document"` emits one chunk per `startDocument` … `endDocument`. |
| `indent` | `number \| string` | – | Indentation per nesting level: a number of spaces or a string such as `"\t"`. |
| `lineBreak` | `string` | `"\n"` (when `indent` is set), `""` otherwise | Line break string used between lines. |
| `comments` | `boolean` | `false` | Emit `comment` events as JSONC comments (`// ...` or `/* ... */`). When `false`, `comment` events are omitted. |

### `TextToEventTransformStream(options?)` / `TextToEventWritableStream(handler, options?)`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `skipDocument` | `boolean` | `false` | Do not emit `startDocument` / `endDocument` events. |
| `multiple` | `boolean` | `false` | Allow multiple root elements in one stream. When `false`, a second root element is an error. |

### `EventToTextTransformStream(options?)`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `indent` | `number \| string` | – | Indentation per nesting level: a number of spaces or a string such as `"\t"`. |
| `lineBreak` | `string` | `""` | String appended after each output block (e.g. `"\n"`). |
| `summarize` | `boolean \| "default" \| "element" \| "document"` | `"default"` | Output granularity. `"default"` (`false`) emits one chunk per event, `"element"` emits one chunk per top-level element, `"document"` (`true`) emits one chunk per `startDocument` … `endDocument`. |

Text and attribute values are escaped automatically.

### `EventToObjectTransformStream<T>(options?)`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `mapDocument` | `(doc: XMLDocumentNode, ctx: { skip }) => T \| typeof skip` | – | Map each completed `XMLDocumentNode` to a custom value (infers `T`) or return `skip` to omit it. |
| `ignoreWhitespaceText` | `boolean` | `false` | Omit whitespace-only `text` events from the reconstructed tree. |
| `ignoreComments` | `boolean` | `false` | Omit `comment` events from the reconstructed tree. |

### `ObjectToEventTransformStream<T>(options?)`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `makeDocument` | `boolean` | `true` | Wrap each emitted top-level node in `startDocument` / `endDocument`. |
| `mapNode` | `(value: T, ctx: { skip }) => XMLNode \| typeof skip` | – | Map custom input values into `XMLNode` (or return `skip` to omit them). |

### `EventToDOMTransformStream<T>(options?)`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `document` | `DOMDocumentFactoryLike<T>` | `globalThis.document` | DOM `Document` factory used to construct nodes (browser `document`, `jsdom`, `happy-dom`, `linkedom`, `@xmldom/xmldom`, etc.). |
| `createDocument` | `boolean` | `true` | Create a new XML `Document` via `document.implementation.createDocument(null, null)` when available; otherwise build a `DocumentFragment`. |
| `ignoreWhitespaceText` | `boolean` | `false` | Omit whitespace-only `text` events. |
| `ignoreComments` | `boolean` | `false` | Omit `comment` events. |

### `DOMToEventTransformStream(options?)`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `makeDocument` | `boolean` | `true` | Wrap each emitted top-level DOM node in `startDocument` / `endDocument`. |
| `selfClosingEmptyElements` | `boolean` | `false` | Emit `selfClosing: true` for element nodes with no child nodes. |

### `TextToEventTransformStream(options?)` / `TextToEventWritableStream(handler, options?)`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `header` | `boolean \| string[]` | `false` | `true`: treat the first row as `startHeaderRow` / `endHeaderRow` and attach `header` names to subsequent `column` events. `string[]`: synthesize a header row from the given names. |
| `delimiter` | `string` | `","` | Single-character field delimiter (e.g. `"\t"` for TSV). |
| `quote` | `string` | `'"'` | Single-character quote character. |
| `skipDocument` | `boolean` | `false` | Do not emit `startDocument` / `endDocument` events. |
| `skipEmptyLines` | `boolean` | `false` | Skip empty lines instead of emitting a single empty-column row. |
| `stripBom` | `boolean` | `true` | Strip a leading UTF-8 BOM (`\uFEFF`) if present. |
| `onParseBefore` / `onParseAfter` / `onParseLoopBefore` / `onParseLoopAfter` | `(status) => void` | – | Debug hooks that receive the internal parser status. |

### `EventToTextTransformStream(options?)`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `delimiter` | `string` | `","` | Single-character field delimiter. |
| `quote` | `string` | `'"'` | Single-character quote character. |
| `lineBreak` | `string` | `"\r\n"` | Line break string appended after each row. |
| `quotePolicy` | `"minimal" \| "all"` | `"minimal"` | `"minimal"` quotes only fields containing delimiters, quotes, or line breaks; `"all"` quotes every field. |
| `summarize` | `boolean \| "default" \| "row" \| "document"` | `"default"` | Output granularity. `"default"` (`false`) emits one chunk per event, `"row"` emits one chunk per row, `"document"` (`true`) emits one chunk per `startDocument` … `endDocument`. |

### `EventToObjectTransformStream<T>(options?)`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `mapRow` | `({ columns, headers, rowIndex, skip }) => T \| typeof skip` | `EventToObjectTransformStream.toObject` | Map each record row's column events and metadata into `T` (infers `T`) or return `skip` to omit the row. Use `EventToObjectTransformStream.toArray` for `string[]` rows. |

### `ObjectToEventTransformStream<T>(options?)`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `makeDocument` | `boolean` | `true` | Wrap the stream in `startDocument` / `endDocument`. |
| `header` | `boolean \| readonly string[]` | `false` | `readonly string[]`: explicit column order and header names. `true`: infer headers from the first object row's keys. |
| `emitHeader` | `boolean` | `true` when `header` is enabled, `false` otherwise | Emit `startHeaderRow` … `endHeaderRow` before the first record row (or on flush if explicit headers were given). |
| `mapRow` | `(row: T, { headers, rowIndex, skip }) => Iterable<ObjectToSACColumnInput> \| typeof skip` | – | Custom row-to-columns mapper (supports `{ value, header?, quoted? }` metadata and `skip`). |
| `formatValue` | `(value, { index, header, rowIndex }) => ObjectToSACColumnInput` | – | Custom cell serializer for default object/iterable mapping. |

### `TextToEventTransformStream(options?)` / `TextToEventWritableStream(handler, options?)`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `skipDocument` | `boolean` | `false` | Do not emit `startDocument` / `endDocument` events. |
| `comments` | `boolean` | `false` | Emit `comment` events for `# ...` comments. |
| `onParseBefore` / `onParseAfter` / `onParseLoopBefore` / `onParseLoopAfter` | `(status) => void` | – | Debug hooks that receive the internal parser status. |

### `EventToTextTransformStream(options?)`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `lineBreak` | `string` | `"\n"` | Line break string appended after each statement. |
| `comments` | `boolean` | `false` | Emit `comment` events as `# ...` lines. When `false`, `comment` events are omitted. |
| `summarize` | `boolean \| "default" \| "document"` | `"default"` | Output granularity. `"default"` (`false`) emits one chunk per event, `"document"` (`true`) emits one chunk per `startDocument` … `endDocument`. |

### `ObjectToEventTransformStream<T>(options?)`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `makeDocument` | `boolean` | `true` | Wrap each written table object in `startDocument` / `endDocument`. |
| `unSupported` | `"ignore" \| "error" \| (arg: { value, skip }) => unknown` | `"ignore"` | How to handle values that cannot be represented in TOML (`null`, `undefined`, `function`, `symbol`, `bigint`, invalid `Date`). `"ignore"` omits them, `"error"` errors the stream, and a function can return a replacement value or `skip`. |

### `TextToEventTransformStream(options?)`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `skipDocument` | `boolean` | `false` | Do not emit `startDocument` / `endDocument` events. |
| `comments` | `boolean` | `false` | Emit `comment` events for `: ...` comment lines. |
| `stripBom` | `boolean` | `true` | Strip a leading UTF-8 BOM (`\uFEFF`) at the start of the stream. |
| `flushIncomplete` | `boolean` | `false` | Dispatch a pending event with non-empty `data` buffer if the stream ends without a trailing blank line (`false` matches the WHATWG SSE specification). |

### `EventToTextTransformStream(options?)`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `lineBreak` | `string` | `"\n"` | Line break sequence used in serialized output. |
| `comments` | `boolean` | `false` | Serialize `comment` events as `: ...` lines. When `false`, `comment` events are omitted. |

### Optional `./json` Bridge Streams

- **`XMLEventToJSONEventTransformStream(options?)`** (`@simple-api-stream/xml/json`): `makeDocument?: boolean` (`true`), `ignoreWhitespaceText?: boolean` (`false`), `ignoreComments?: boolean` (`false`).
- **`JSONEventToXMLEventTransformStream(options?)`** (`@simple-api-stream/xml/json`): `makeDocument?: boolean` (`true`), `multiple?: boolean` (`false`).
- **`CSVEventToJSONEventTransformStream(options?)`** (`@simple-api-stream/csv/json`): `rowFormat?: "auto" | "object" | "array"` (`"auto"`), `multiple?: boolean` (`false`), `makeDocument?: boolean` (`true`), `includeHeaderRow?: boolean` (`false`).
- **`JSONEventToCSVEventTransformStream(options?)`** (`@simple-api-stream/csv/json`): `makeDocument?: boolean` (`true`), `header?: "auto" | boolean | readonly string[]` (`"auto"`), `emitHeader?: boolean`, `formatValue?: ObjectToSACValueFormatter`.
- **`TOMLEventToJSONEventTransformStream(options?)`** (`@simple-api-stream/toml/json`): `makeDocument?: boolean` (`true`).
- **`JSONEventToTOMLEventTransformStream(options?)`** (`@simple-api-stream/toml/json`): `multiple?: boolean` (`false`), plus `ObjectToEventTransformStreamOptions` (`makeDocument`, `unSupported`).

### `responseToTextStream(response, options?)` / `parse*Response(response, options?)`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `checkOk` | `boolean` | `false` | Throw `ResponseStreamError` if `!response.ok`. |
| `checkContentType` | `boolean \| RegExp \| ((contentType: string \| null) => boolean)` | `true` (for `parse*Response`) | Validate the `Content-Type` header (`false` disables validation). |
| `encoding` | `string` | `charset` from `Content-Type`, or `"utf-8"` | Character encoding passed to `TextDecoderStream`. |
| `decoder` | `TextDecoderOptions` | – | Options forwarded to `TextDecoderStream` (`fatal`, `ignoreBOM`). |
| `parser` | Format-specific parser options | – | Available on all `parse*Response` helpers; forwarded to the underlying `*TextTo*TransformStream`. |
| `object` | Format-specific object options | – | Available on `parseResponse`, `parseResponse`, `parseResponse`, and `parseResponse`; forwarded to `*ToObjectTransformStream`. |
| `mapMessage` | `(message: SSEMessage, ctx: { skip }) => T \| typeof skip` | – | Available on `parseResponse`; maps each `SSEMessage` into `T` or returns `skip` to filter out messages (e.g. `"[DONE]"`). |

---

## 📜 Event Formats

Events are plain objects with a `name` discriminator, so they can be narrowed with `switch (event.name)` in TypeScript. Event types (`StreamEvent`, `*Event`), `EventHandler`, and `EventResolver` are exported flat from each package.

### Shared Core Events (`@simple-api-stream/core`)

| Event `name` | JSON (SAJ) | XML (SAX) | CSV (SAC) | TOML (SAT) | INI (SAI) | YAML (SAY) | SSE |
|--------------|-----------|-----------|-----------|------------|-----------|------------|-----|
| `startDocument` / `endDocument` | Yes (`skipDocument` to omit) | Yes (`skipDocument` to omit) | Yes (`skipDocument` to omit) | Yes (`skipDocument` to omit) | Yes (`skipDocument` to omit) | Yes (`skipDocument` to omit) | Yes (`skipDocument` to omit) |
| `comment` | Opt-in (`allowComments: true`) | Yes (always) | – | Opt-in (`comments: true`) | Opt-in (`comments: true`) | Opt-in (`comments: true`) | Opt-in (`comments: true`) |
| `error` | Opt-in (`multiple: "json-seq"`, `errorToEvent: true`) | – | – | – | – | – | – |

### SAJ (Simple API for JSON)

| `name` | Extra fields |
|--------|--------------|
| `startDocument` | `kind: "json"` |
| `endDocument` | – |
| `error` | `error: unknown` (emitted when `multiple: "json-seq"` and `errorToEvent: true`) |
| `startMap` / `endMap` | – |
| `startArray` / `endArray` | – |
| `key` | `key: string` |
| `value` | `type: "string" \| "number" \| "boolean" \| "null"`, `value` |
| `comment` | `comment: string`, `style?: "line" \| "block"` (emitted when `allowComments: true`) |

Example for `{ "a": [1, null] }`:

```js
{ "name": "startDocument", "kind": "json" }
{ "name": "startMap" }
{ "name": "key", "key": "a" }
{ "name": "startArray" }
{ "name": "value", "type": "number", "value": 1 }
{ "name": "value", "type": "null", "value": null }
{ "name": "endArray" }
{ "name": "endMap" }
{ "name": "endDocument" }
```

### SAX (Simple API for XML)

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

Example for `<a href="https://example.com">Hello</a>`:

```js
{ "name": "startDocument", "kind": "xml" }
{ "name": "startElement", "tagName": "a", "attrs": { "href": "https://example.com" }, "selfClosing": false }
{ "name": "text", "text": "Hello" }
{ "name": "endElement", "tagName": "a" }
{ "name": "endDocument" }
```

A self-closing tag such as `<br/>` produces a `startElement` with `selfClosing: true` immediately followed by an `endElement`.

### SAC (Simple API for CSV)

| `name` | Extra fields |
|--------|--------------|
| `startDocument` | `kind: "csv"` |
| `endDocument` | – |
| `startHeaderRow` / `endHeaderRow` | – |
| `startRecordRow` / `endRecordRow` | – |
| `column` | `value: string`, `index?: number`, `header?: string`, `quoted?: boolean` |

Example for `id,name\n1,Alice` with `{ header: true }`:

```js
{ "name": "startDocument", "kind": "csv" }
{ "name": "startHeaderRow" }
{ "name": "column", "value": "id", "index": 0, "quoted": false }
{ "name": "column", "value": "name", "index": 1, "quoted": false }
{ "name": "endHeaderRow" }
{ "name": "startRecordRow" }
{ "name": "column", "value": "1", "index": 0, "header": "id", "quoted": false }
{ "name": "column", "value": "Alice", "index": 1, "header": "name", "quoted": false }
{ "name": "endRecordRow" }
{ "name": "endDocument" }
```

### SAT (Simple API for TOML)

| `name` | Extra fields |
|--------|--------------|
| `startDocument` | `kind: "toml"` |
| `endDocument` | – |
| `comment` | `comment: string` (emitted when `comments: true`) |
| `table` | `path: string[]` (`[a.b]`) |
| `arrayTable` | `path: string[]` (`[[a.b]]`) |
| `key` | `path: string[]` (`a.b = ...`) |
| `startArray` / `endArray` | – |
| `startInlineTable` / `endInlineTable` | – |
| `value` | `type: "string" \| "integer" \| "float" \| "boolean" \| "offsetDateTime" \| "localDateTime" \| "localDate" \| "localTime"`, `value` |

### SAI (Simple API for INI)

| `name` | Extra fields |
|--------|--------------|
| `startDocument` | `kind: "ini"` |
| `endDocument` | – |
| `comment` | `comment: string`, `prefix?: string` (emitted when `comments: true`) |
| `section` | `section: string` (`[section]`) |
| `entry` | `key: string`, `value: string` (`key = value`) |

### SAY (Simple API for YAML)

| `name` | Extra fields |
|--------|--------------|
| `startDocument` | `kind: "yaml"` |
| `endDocument` | – |
| `comment` | `comment: string` (emitted when `comments: true`) |
| `startMap` / `endMap` | `flow?: boolean`, `anchor?: string`, `tag?: string` |
| `startArray` / `endArray` | `flow?: boolean`, `anchor?: string`, `tag?: string` |
| `key` | `key: string` |
| `scalar` | `type: "string" \| "number" \| "boolean" \| "null"`, `value`, `style?: "plain" \| "single" \| "double" \| "literal" \| "folded"`, `anchor?: string`, `tag?: string` |
| `alias` | `alias: string` |

### SSE (Server-Sent Events)

| `name` | Extra fields |
|--------|--------------|
| `startDocument` | `kind: "sse"` |
| `endDocument` | – |
| `comment` | `comment: string` (emitted when `comments: true`) |
| `message` | `data: string`, `event?: string`, `id?: string`, `retry?: number` |

Example for `event: update\nid: 42\ndata: hello\n\n`:

```js
{ "name": "startDocument", "kind": "sse" }
{ "name": "message", "event": "update", "id": "42", "data": "hello" }
{ "name": "endDocument" }
```

---

## ⚠️ Error Handling

- Malformed input errors the stream. With `TransformStream`s, both the readable side (e.g. `for await`) and pending writes reject.
- With the `*EventWritableStream` classes, errors are reported to the handler's `onError` callback.
- Errors carry a snapshot of the internal state for debugging (e.g. `buffer`, `state`, `pos`). The error classes are available from `@simple-api-stream/core`, `streams` on `@simple-api-stream/{json,xml,csv,toml}`, and the `./json` subpaths:

| Error class | Import from |
|-------------|-------------|
| `ResponseStreamError` | `@simple-api-stream/core` |
| `TextToEventParserError` | `@simple-api-stream/{json,xml,csv,toml,ini,yaml}` |
| `BinaryToEventParserError` | `@simple-api-stream/{cbor,msgpack}` |
| `EventToObjectTransformStreamError` | `@simple-api-stream/{json,xml,csv,toml,ini,yaml,cbor,msgpack}` |
| `ObjectToEventTransformStreamError` | `@simple-api-stream/{json,xml,csv,toml,ini,yaml,cbor,msgpack}` |
| `EventToTextTransformStreamError` | `@simple-api-stream/{json,xml,csv,toml,ini,yaml}` |
| `EventToBinaryTransformStreamError` | `@simple-api-stream/{cbor,msgpack}` |
| `EventToDOMTransformStreamError` / `DOMToEventTransformStreamError` | `@simple-api-stream/xml` |
| `ResolveToEventReadableStreamError` | `@simple-api-stream/{xml,csv}` |
| `XMLEventToJSONEventTransformStreamError` | `@simple-api-stream/xml/json` |
| `CSVEventToJSONEventTransformStreamError` | `@simple-api-stream/csv/json` |
| `TOMLEventToINIEventTransformStreamError` | `@simple-api-stream/ini/toml` |
| `YAMLEventToJSONEventTransformStreamError` | `@simple-api-stream/yaml/json` |
| `CBOREventToJSONEventTransformStreamError` | `@simple-api-stream/cbor/json` |
| `MsgPackEventToJSONEventTransformStreamError` | `@simple-api-stream/msgpack/json` |

```ts
import { TextToEventTransformStream, TextToEventParserError } from "@simple-api-stream/json";

try {
  for await (const event of textStream.pipeThrough(new TextToEventTransformStream())) {
    // ...
  }
}
catch (e) {
  if (e instanceof TextToEventParserError)
    console.error(e.message, e.state, e.pos);
}
```

---

## 📚 Exports

```ts
// Core contracts
import {
  responseToByteStream,
  responseToTextStream,
  ResponseStreamError,
  parseMediaType,
  extractCharset,
  type SimpleApiParser,
  type ResponseLike,
  type ContentTypeMatcher,
  type ResponseToByteStreamOptions,
  type ResponseToTextStreamOptions,
  type StartDocumentSAEventInterface,
  type EndDocumentSAEventInterface,
  type ErrorSAEventInterface,
  type CommentSAEventInterface,
  // Deprecated since v2.2.0 (internal event classes and event type
  // constants; for the classes, use the *SAEventInterface types above):
  // SAEvent, StartDocumentEvent, EndDocumentEvent, ErrorEvent, CommentEvent,
  // SA_START_DOCUMENT_EVENT_TYPE, SA_END_DOCUMENT_EVENT_TYPE,
  // SA_ERROR_EVENT_TYPE, SA_COMMENT_EVENT_TYPE
} from "@simple-api-stream/core";

// Text format packages (@simple-api-stream/{json,xml,csv,toml,ini,yaml})
// all export the same flat top-level API:
import {
  TextToEventTransformStream,
  TextToEventWritableStream,
  TextToEventParser,
  TextToEventParserError,
  EventToObjectTransformStream,
  ObjectToEventTransformStream,
  EventToTextTransformStream,
  ResolveToEventReadableStream,
  parseResponse,
  type StreamEvent,
  type EventHandler,
  type EventResolver,
} from "@simple-api-stream/json";

// XML also exports DOM streams and XMLNode AST types:
import {
  EventToDOMTransformStream,
  DOMToEventTransformStream,
  type XMLNode,
  type XMLDocumentNode,
  type DOMNodeLike,
} from "@simple-api-stream/xml";

// Binary format packages (@simple-api-stream/{cbor,msgpack}):
import {
  BinaryToEventTransformStream,
  BinaryToEventWritableStream,
  BinaryToEventParser,
  EventToObjectTransformStream as CBOREventToObjectTransformStream,
  ObjectToEventTransformStream as CBORObjectToEventTransformStream,
  EventToBinaryTransformStream,
  ResolveToEventReadableStream as CBORResolveToEventReadableStream,
  parseResponse as parseCBORResponse,
  CBORTaggedValue,
  CBORSimpleValue,
} from "@simple-api-stream/cbor";

// SSE streaming utilities:
import {
  TextToEventTransformStream as SSETextToEventTransformStream,
  EventToTextTransformStream as SSEEventToTextTransformStream,
  parseResponse as parseSSEResponse,
  type SSEMessage,
} from "@simple-api-stream/sse";

// Optional cross-format event bridges:
import { XMLEventToJSONEventTransformStream, JSONEventToXMLEventTransformStream } from "@simple-api-stream/xml/json";
import { CSVEventToJSONEventTransformStream, JSONEventToCSVEventTransformStream } from "@simple-api-stream/csv/json";
import { TOMLEventToJSONEventTransformStream, JSONEventToTOMLEventTransformStream } from "@simple-api-stream/toml/json";
import { INIEventToTOMLEventTransformStream, TOMLEventToINIEventTransformStream } from "@simple-api-stream/ini/toml";
import { INIEventToJSONEventTransformStream, JSONEventToINIEventTransformStream } from "@simple-api-stream/ini/json";
import { YAMLEventToJSONEventTransformStream, JSONEventToYAMLEventTransformStream } from "@simple-api-stream/yaml/json";
import { CBOREventToJSONEventTransformStream, JSONEventToCBOREventTransformStream } from "@simple-api-stream/cbor/json";
import { MsgPackEventToJSONEventTransformStream, JSONEventToMsgPackEventTransformStream } from "@simple-api-stream/msgpack/json";
```

---

## 🧪 Examples

Runnable examples live under [`examples/`](./examples):

- [`examples/json-seq-progress`](./examples/json-seq-progress) — Stream long-running API progress updates over a single `fetch()` request using `application/json-seq` (RFC 7464) and `@simple-api-stream/json`, with a Vite server/client demo (also available on StackBlitz).
- [`examples/tar-streaming`](./examples/tar-streaming) — List entries in a `.tar`, `.tar.gz`, or `.tgz` archive from Node.js without buffering the whole archive or any entry body in memory, using `@simple-api-stream/tar`.
- [`examples/tar-browser-archive`](./examples/tar-browser-archive) — Browser-only demo that stages, edits, and extracts files in the Origin Private File System (OPFS) and streams them directly into a `.tar.gz` archive using `@simple-api-stream/tar` and `CompressionStream("gzip")` (also available on StackBlitz).

---

## 🛠 Development

```bash
npm install
npm run lint       # ESLint (type-aware)
npm run typecheck  # TypeScript check across root and all workspaces
npm test           # Vitest with coverage across all packages
npm run build      # Build all @simple-api-stream/* packages (ESM + .d.ts)
```

On Windows, you can also bootstrap Git, Node.js LTS (`>= 24`), Visual Studio Code, and `npm ci` using [WinGet Configuration](./.config/configuration.winget):

```powershell
winget configure -f .\.config\configuration.winget
```

- Packages live under `packages/*` (`core`, `json`, `xml`, `csv`, `toml`, `ini`, `yaml`, `sse`, `cbor`, `msgpack`, `multipart`, `bson`, `protobuf`, `urlencoded`, `tar`); unit tests are colocated as `*.test.ts`.
- Relative imports use explicit `.js` extensions (`moduleResolution: "NodeNext"`).

## 🔗 See Also

- **Web Platform**: [WHATWG Streams Standard](https://streams.spec.whatwg.org/), [WHATWG Fetch Standard](https://fetch.spec.whatwg.org/), [WHATWG Encoding Standard](https://encoding.spec.whatwg.org/)
- **JSON**: [RFC 8259 (JSON)](https://datatracker.ietf.org/doc/html/rfc8259), [RFC 7464 (JSON Text Sequences)](https://datatracker.ietf.org/doc/html/rfc7464), [RFC 8142 (GeoJSON Text Sequences)](https://datatracker.ietf.org/doc/html/rfc8142), [JSON Lines](https://jsonlines.org/), [NDJSON](https://github.com/ndjson/ndjson-spec)
- **XML**: [W3C XML 1.0 (Fifth Edition)](https://www.w3.org/TR/xml/), [W3C XML Stylesheet Processing Instruction](https://www.w3.org/TR/xml-stylesheet/), [WHATWG DOM Standard](https://dom.spec.whatwg.org/), [WHATWG HTML Named Character References](https://html.spec.whatwg.org/multipage/named-characters.html)
- **CSV**: [RFC 4180 (CSV)](https://datatracker.ietf.org/doc/html/rfc4180), [IANA `text/tab-separated-values`](https://www.iana.org/assignments/media-types/text/tab-separated-values)
- **TOML**: [TOML v1.0.0 Specification](https://toml.io/en/v1.0.0), [RFC 3339 (Date and Time on the Internet)](https://datatracker.ietf.org/doc/html/rfc3339)
- **INI**: [INI file (Wikipedia)](https://en.wikipedia.org/wiki/INI_file)
- **YAML**: [YAML 1.2.2 Specification](https://yaml.org/spec/1.2.2/), [YAML 1.2 Core Schema](https://yaml.org/spec/1.2.2/#103-core-schema), [RFC 9512 (`application/yaml`)](https://datatracker.ietf.org/doc/html/rfc9512)
- **SSE**: [WHATWG HTML Living Standard — Server-Sent Events](https://html.spec.whatwg.org/multipage/server-sent-events.html)
- **CBOR**: [RFC 8949 (CBOR)](https://datatracker.ietf.org/doc/html/rfc8949), [RFC 8742 (CBOR Sequences)](https://datatracker.ietf.org/doc/html/rfc8742)
- **MessagePack**: [MessagePack Specification](https://github.com/msgpack/msgpack/blob/master/spec.md)
- **Multipart**: [RFC 2046 (MIME Media Types — Multipart)](https://datatracker.ietf.org/doc/html/rfc2046#section-5.1), [RFC 7578 (`multipart/form-data`)](https://datatracker.ietf.org/doc/html/rfc7578)
- **BSON**: [BSON Specification 1.1](https://bsonspec.org/spec.html), [MongoDB Extended JSON v2](https://www.mongodb.com/docs/manual/reference/mongodb-extended-json/)
- **Protobuf**: [Protocol Buffers Encoding (Binary Wire Format)](https://protobuf.dev/programming-guides/encoding/)
- **URL-encoded**: [WHATWG URL Standard — `application/x-www-form-urlencoded`](https://url.spec.whatwg.org/#application/x-www-form-urlencoded)
- **TAR**: [POSIX.1-2001 `pax` Archive Format](https://pubs.opengroup.org/onlinepubs/9699919799/utilities/pax.html), [GNU Tar Archive Format](https://www.gnu.org/software/tar/manual/html_node/Standard.html), [WHATWG Compression Streams Standard](https://compression.spec.whatwg.org/)

## 📄 License

[MIT](./LICENSE)
