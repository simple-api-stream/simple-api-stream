# Changelog

All notable changes to this project will be documented in this file.  
Adheres to [Keep a Changelog](https://keepachangelog.com/en/1.0.0/) and uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [2.2.1] - 2026-12-11

**Changed**:

- Added the `simple-api-stream` keyword to all `@simple-api-stream/*` packages for npm discoverability.
- Documentation audit: corrected the `@simple-api-stream/core` README and root README to mark the legacy event classes (`SAEvent`, `StartDocumentEvent`, `EndDocumentEvent`, `ErrorEvent`, `CommentEvent`) and the `SA_*_EVENT_TYPE` constants as deprecated since v2.2.0, completed the core exports lists (`responseToByteStream`, `ResponseLike`, `ResponseToByteStreamOptions`), linked the `examples/` demos from the root README, and added Installation sections to the `bson`, `multipart`, `protobuf`, `tar`, and `urlencoded` package READMEs.

## [2.2.0] - 2026-12-07

**Added**:

- `@simple-api-stream/sse`:
  - Added `EventToObjectTransformStream` and `ObjectToEventTransformStream` for converting between SSE events and `SSEMessage` objects (with `mapMessage` / `skip` support).
  - Added `@simple-api-stream/sse/json` subpath exporting `SSEEventToJSONEventTransformStream` (supporting `mode: "payload"` with `skipData` for JSON-over-SSE streams such as LLM APIs, and `mode: "message"` for full `SSEMessage` objects) and `JSONEventToSSEEventTransformStream` (`@simple-api-stream/json` declared as an optional peer dependency).
- `@simple-api-stream/urlencoded`:
  - Added new streaming `application/x-www-form-urlencoded` (SAU = Simple API for URL-encoded) package with `BinaryToEventParser` (WHATWG URL Standard compliant byte-level incremental parser supporting chunk-split `%XX` / multi-byte UTF-8, `plusAsSpace`, `strict`, `stripLeadingQuestionMark`, `encoding` / `decoder`, `maxEntries` / `maxKeyBytes` / `maxValueBytes`, and `skipDocument`), `BinaryToEventTransformStream`, `BinaryToEventWritableStream`, `EventToBinaryTransformStream` (`spaceAsPlus`, `omitEmptyEquals`, `summarize`), `TextToEventTransformStream`, `TextToEventWritableStream`, `EventToTextTransformStream`, `ResolveToEventReadableStream`, and `parseResponse` (validating `Content-Type` and extracting `charset`).
  - Added type-safe `mode` switching (`"entries"` default `[string, string]` O(1) streaming with optional `mapEntry`, `"urlSearchParams"`, and `"object"` with `duplicates: "auto" | "array" | "last" | "first"`) on `EventToObjectTransformStream`, `ObjectToEventTransformStream`, and `parseResponse`.
  - Added `@simple-api-stream/urlencoded/json` subpath exporting `UrlEncodedEventToJSONEventTransformStream` (`mode: "object"` or O(1) streaming `"entries"`) and `JSONEventToUrlEncodedEventTransformStream` (`@simple-api-stream/json` declared as an optional peer dependency).
- `@simple-api-stream/tar`:
  - Added new streaming TAR (POSIX USTAR / PAX / GNU) package with `BinaryToEventTransformStream` (pull-driven per-entry `ReadableStream` bodies, `AsyncDisposable` / `await using` automatic draining of unread entries, PAX `x`/`g` and GNU `L`/`K` extension support, and `maxEntries` / `maxEntrySize` / `maxMetaBytes` limits), `BinaryToEventWritableStream`, `EventToBinaryTransformStream` (512-byte-aligned output with automatic PAX extended header generation), `EventToObjectTransformStream` (type-safe `mode: "entry"` streaming `TarEntry` with `.bytes()`/`.text()`/`.json()` or `mode: "buffered"` `TarBufferedEntry`), `ObjectToEventTransformStream`, `ResolveToEventReadableStream` (`.file()`, `.directory()`, `.symlink()`), `normalizeTarPath` path-traversal guard, and `parseResponse` with automatic `.tar.gz` (`.tgz`) gzip decompression (`gzip: "auto"` via magic bytes `0x1f 0x8b` and Web Standard `DecompressionStream("gzip")`).

**Deprecated**:

- `@simple-api-stream/core`: Deprecated the public event class re-exports (`SAEvent`, `StartDocumentEvent`, `EndDocumentEvent`, `ErrorEvent`, `CommentEvent`, and `SA_*_EVENT_TYPE` constants) in `src/index.ts`; all format packages now implement their own internal event classes against the shared `@simple-api-stream/core` event interfaces.
- `@simple-api-stream/multipart`: Deprecated the public event class re-exports (`MultipartEvent` and `*EventClass`) in `src/index.ts`.

## [2.1.1] - 2026-12-03

**Changed**:

- Added English JSDoc comments to exported APIs, `*Options` properties, and parameterized methods/functions (`@param`) across all packages for improved IDE IntelliSense in `.d.ts` declarations.

## [2.1.0] - 2026-12-02

**Added**:

- `@simple-api-stream/core`: Added `ResponseLike` (`{ headers, body, ok?, status?, statusText? }`) and widened `responseToByteStream` / `responseToTextStream` (and `parseResponse` across all format packages) to accept Fetch `Response`, Fetch `Request`, and any compatible `{ headers, body }` object.
- `@simple-api-stream/sse`: Added `TextToEventWritableStream` (with `EventHandler` / `SSEHandler`) and `ResolveToEventReadableStream` (with `EventResolver` / `SSEResolver`) for API parity across all format packages.
- `@simple-api-stream/multipart`:
  - Added new streaming multipart (RFC 2046 / RFC 7578: `multipart/form-data`, `multipart/mixed`, `multipart/byteranges`, …) package with `BinaryToEventTransformStream` (Type 1: `StartDocument`, `StartPart`, `PartHeader`, `PartBody` with pull-driven `ReadableStream`, `EndPart`, `EndDocument`), `BinaryToEventWritableStream`, `EventToResponseTransformStream` / `ResponseToEventTransformStream` (Type 2: `PartResponse` wrapping each part as a Fetch `Response`, with `ResponseToEventTransformStream` also accepting plain `Response` streams), `EventToBinaryTransformStream`, `ResolveToEventReadableStream`, `parseResponse`, `extractBoundary`, and `parseContentDisposition` (including RFC 5987 `filename*`).
  - All multipart stream events implement `AsyncDisposable` (`[Symbol.asyncDispose]()`), supporting `for await (await using event of stream)` for deterministic draining of unread/skipped part bodies with end-to-end backpressure.
- `@simple-api-stream/bson`:
  - Added new streaming BSON 1.1 (SAB = Simple API for BSON) package with `BinaryToEventParser`, `BinaryToEventTransformStream`, `BinaryToEventWritableStream` (supporting `multiple: true` for concatenated `.bson` dumps), `EventToBinaryTransformStream`, `EventToObjectTransformStream`, `ObjectToEventTransformStream`, `ResolveToEventReadableStream`, `parseResponse`, and BSON value wrappers (`BSONObjectId`, `BSONBinary`, `BSONTimestamp`, `BSONDecimal128` with IEEE 754-2008 BID encode/decode, `BSONRegExp`, `BSONCode`, `BSONMinKey`, `BSONMaxKey`, `BSONSymbol`, `BSONDBPointer`).
  - Added `@simple-api-stream/bson/json` subpath exporting `BSONEventToJSONEventTransformStream` (MongoDB Extended JSON v2 `"relaxed"` / `"canonical"` modes) and `JSONEventToBSONEventTransformStream` (`@simple-api-stream/json` declared as an optional peer dependency).
- `@simple-api-stream/protobuf`:
  - Added new streaming Protocol Buffers wire-format (SAPB = Simple API for Protobuf) package with `BinaryToEventParser`, `BinaryToEventTransformStream`, `BinaryToEventWritableStream` (supporting `delimited: true` for varint length-prefixed message streams), `EventToBinaryTransformStream`, `EventToObjectTransformStream`, `ObjectToEventTransformStream`, `ResolveToEventReadableStream`, `parseResponse`, and wire-type helpers (varint, ZigZag, fixed32/fixed64 int/uint/float/double, and packed repeated field decoders).

## [2.0.1] - 2026-12-01

**Security**:

- Enabled npm provenance and staged publishing (`npm stage publish --provenance`) via GitHub Actions using npm Trusted Publishing (OIDC) in `.github/workflows/publish.yml`.

## [2.0.0] - 2026-11-30

**Breaking Changes**:

- **Unified format-agnostic public API across all format packages** (`@simple-api-stream/{json,xml,csv,toml,ini,yaml,sse,cbor,msgpack}`):
  - Removed the `events`, `streams`, `eventInterfaces`, and `interfaces` namespace exports. All streams, parsers, error classes, option types, event types (`StreamEvent`, `*Event`), `EventHandler`, and `EventResolver` are now exported flat at the package top level.
  - When combining multiple format packages in one file, use ESM namespace imports (e.g. `import * as json from "@simple-api-stream/json"`).
- **Event name alignment**:
  - `@simple-api-stream/json`: Renamed `startObject` / `endObject` events (and `onStartObject` / `onEndObject`, `startObject()` / `endObject()`, parser state/stack names) to `startMap` / `endMap` for consistency with CBOR and MessagePack.
  - `@simple-api-stream/yaml`: Renamed `startMapping` / `endMapping` to `startMap` / `endMap` and `startSequence` / `endSequence` to `startArray` / `endArray`.
- **Consistent `multiple` defaults**:
  - `@simple-api-stream/xml`: Changed `TextToEventParser` / `TextToEventTransformStream` `multiple` default from `true` to `false`.
  - `@simple-api-stream/cbor` & `@simple-api-stream/msgpack`: Changed `EventToObjectTransformStream` `multiple` default from `true` to `false` to match their parsers and `@simple-api-stream/json`.

### Migration Table (v1.x → v2.0.0)

| v1.x Export | v2.0.0 Export |
|---|---|
| `JSONTextToSAJTransformStream`, `XMLTextToSAXTransformStream`, `CSVTextToSACTransformStream`, `TOMLTextToSATTransformStream`, `INITextToSAITransformStream`, `YAMLTextToSAYTransformStream`, `SSETextToEventTransformStream` | `TextToEventTransformStream` |
| `CBORBinaryToSACBTransformStream`, `MsgPackBinaryToSAMPTransformStream` | `BinaryToEventTransformStream` |
| `SAJToJSONTextTransformStream`, `SAXToXMLTextTransformStream`, `SACToCSVTextTransformStream`, `SATToTOMLTextTransformStream`, `SAIToINITextTransformStream`, `SAYToYAMLTextTransformStream`, `SSEEventToTextTransformStream` | `EventToTextTransformStream` |
| `SACBToCBORBinaryTransformStream`, `SAMPToMsgPackBinaryTransformStream` | `EventToBinaryTransformStream` |
| `*TextToSA*EventWritableStream` | `TextToEventWritableStream` |
| `*BinaryToSA*EventWritableStream` | `BinaryToEventWritableStream` |
| `SA*ToObjectTransformStream` | `EventToObjectTransformStream` |
| `ObjectToSA*TransformStream` | `ObjectToEventTransformStream` |
| `ResolveToSA*ReadableStream` | `ResolveToEventReadableStream` |
| `*TextToSA*Parser` / `*BinaryToSA*Parser` | `TextToEventParser` / `BinaryToEventParser` |
| `parseJSONResponse`, `parseXMLResponse`, `parseCSVResponse`, `parseTOMLResponse`, `parseINIResponse`, `parseYAMLResponse`, `parseSSEResponse`, `parseCBORResponse`, `parseMsgPackResponse` | `parseResponse` |
| `SAXToDOMTransformStream` / `DOMToSAXTransformStream` (`@simple-api-stream/xml`) | `EventToDOMTransformStream` / `DOMToEventTransformStream` |
| `SA*ToSAJTransformStream` / `SAJToSA*TransformStream` (subpath `./json`) | `<Format>EventToJSONEventTransformStream` / `JSONEventTo<Format>EventTransformStream` |
| `SAIToSATTransformStream` / `SATToSAITransformStream` (`@simple-api-stream/ini/toml`) | `INIEventToTOMLEventTransformStream` / `TOMLEventToINIEventTransformStream` |
| `eventInterfaces.SA*EventInterface`, `eventInterfaces.SSEEventInterface` | `StreamEvent` (and flat `*Event` types) |
| `interfaces.SA*Handler` / `interfaces.SA*Resolver` | `EventHandler` / `EventResolver` |
| `streams.*Error` | Top-level `*Error` (e.g. `TextToEventParserError`) |
| `events.*` | Removed (use plain `StreamEvent` objects or `ResolveToEventReadableStream`) |

**Added**:

- Added packed-tarball consumer smoke test (`npm run test:smoke` / `utils/smoke-test.ts`) verifying ESM imports, CJS `require()` compatibility, subpath exports, and TypeScript `.d.ts` resolution in an isolated consumer install, and wired it into CI.
- Enabled CI checks on `release*` pull requests in `.github/workflows/test.yml`.

## [1.3.0] - 2026-11-30

**Added**:

- `@simple-api-stream/core`: Added `responseToByteStream` and `ResponseToByteStreamOptions` for validating Fetch `Response` objects and returning raw `ReadableStream<Uint8Array<ArrayBuffer>>` streams (`responseToTextStream` now delegates to `responseToByteStream`).
- `@simple-api-stream/cbor`:
  - Added new streaming CBOR (SACB = Simple API for CBOR, RFC 8949 / RFC 8742 `application/cbor-seq`) package with `CBORBinaryToSACBTransformStream`, `CBORBinaryToSACBEventWritableStream`, `CBORBinaryToSACBParser`, `SACBToCBORBinaryTransformStream`, `SACBToObjectTransformStream<T>` (with `mapMode`, built-in Tag 0–3 decoders for `Date` & `bigint`, custom tag decoders, and `CBORTaggedValue` / `CBORSimpleValue`), `ObjectToSACBTransformStream<T>` (with optional `encodeTag` hook), `ResolveToSACBReadableStream`, and `parseCBORResponse<T>` (auto-detecting `application/cbor-seq`).
  - Added `@simple-api-stream/cbor/json` subpath exporting `SACBToSAJTransformStream` (with RFC 8949 Section 6.1 byte/float/bigint/undefined/key conversion options) and `SAJToSACBTransformStream` (O(1) streaming SAJ → SACB; `@simple-api-stream/json` declared as an optional peer dependency).
- `@simple-api-stream/msgpack`:
  - Added new streaming MessagePack (SAMP = Simple API for MessagePack) package with `MsgPackBinaryToSAMPTransformStream`, `MsgPackBinaryToSAMPEventWritableStream`, `MsgPackBinaryToSAMPParser`, `SAMPToMsgPackBinaryTransformStream` (streaming when container lengths are declared, automatic buffering when omitted), `SAMPToObjectTransformStream<T>` (with `mapMode`, built-in Timestamp extension `-1` → `Date`, custom extension decoders, and `MsgPackExtValue`), `ObjectToSAMPTransformStream<T>` (with optional `encodeExt` hook), `ResolveToSAMPReadableStream`, and `parseMsgPackResponse<T>`.
  - Added `@simple-api-stream/msgpack/json` subpath exporting `SAMPToSAJTransformStream` and `SAJToSAMPTransformStream` (`@simple-api-stream/json` declared as an optional peer dependency).

## [1.2.0] - 2026-11-27

**Added**:

- `@simple-api-stream/ini`:
  - Added new streaming INI (SAI = Simple API for INI) package with `INITextToSAITransformStream`, `INITextToSAIEventWritableStream`, `SAIToINITextTransformStream`, `SAIToObjectTransformStream<T>`, `ObjectToSAITransformStream<T>`, `ResolveToSAIReadableStream`, `parseINIResponse<T>`, and `INITextToSAIParser` (supporting configurable `delimiters`, `commentPrefixes` preserved via `CommentEvent.prefix`, `inlineComments`, `stripBom`, quoted/escaped values, and `summarize: "default" | "section" | "document"`).
  - Added `@simple-api-stream/ini/toml` subpath exporting `SAIToSATTransformStream` (O(1) streaming SAI → SAT with `splitDots` and `comments`) and `SATToSAITransformStream` (SAT → SAI with `unSupported` handling for arrays, inline tables, and array tables; `@simple-api-stream/toml` declared as an optional peer dependency).
  - Added `@simple-api-stream/ini/json` subpath exporting `SAIToSAJTransformStream` and `SAJToSAITransformStream` (`@simple-api-stream/json` declared as an optional peer dependency).
- `@simple-api-stream/yaml`:
  - Added new streaming YAML 1.2 (SAY = Simple API for YAML) package supporting the YAML 1.2 Core Schema subset: block mappings & sequences, flow collections, literal/folded block scalars (`|` / `>` with chomping and explicit indent), multi-document streams (`---` / `...`), comments, anchors & aliases (`&` / `*`), and merge keys (`<<: *base` / `<<: [*a, *b]`).
  - Exported `YAMLTextToSAYTransformStream`, `YAMLTextToSAYEventWritableStream`, `SAYToYAMLTextTransformStream`, `SAYToObjectTransformStream<T>` (with `multiple` and `mergeKeys`), `ObjectToSAYTransformStream<T>` (with optional automatic `anchors` for shared/circular references), `ResolveToSAYReadableStream`, `parseYAMLResponse<T>`, and `YAMLTextToSAYParser`.
  - Added `@simple-api-stream/yaml/json` subpath exporting `SAYToSAJTransformStream` (with circular reference guard `SAYToSAJTransformStreamError`) and `SAJToSAYTransformStream` (O(1) streaming SAJ → SAY; `@simple-api-stream/json` declared as an optional peer dependency).

## [1.1.1] - 2026-11-25

**Added**:

- `@simple-api-stream/core`: Added `responseToTextStream`, `ResponseStreamError`, `parseMediaType`, and `extractCharset` helpers for validating Fetch `Response` objects (`checkOk`, `checkContentType`, `charset` auto-detection) and decoding them to `ReadableStream<string>`.
- `@simple-api-stream/json`: Added `parseJSONResponse<T>` helper (auto-validates JSON/NDJSON/JSON-seq `Content-Type` and auto-detects `multiple` for NDJSON/JSONL/`application/json-seq`).
- `@simple-api-stream/csv`:
  - Added `SACToObjectTransformStream<T>` (with `mapRow`, `toObject`, `toArray`, and `skip` support), `ObjectToSACTransformStream<T>` (with `makeDocument`, `header`, `emitHeader`, `mapRow`, `formatValue`, and `skip` support), and `parseCSVResponse<T>` (auto-validates CSV/TSV `Content-Type` and auto-sets `delimiter: "\t"` for `text/tab-separated-values`).
  - Added `@simple-api-stream/csv/json` subpath exporting `SACToSAJTransformStream` (O(1) streaming SAC → SAJ with `rowFormat`, `multiple`, `makeDocument`, and `includeHeaderRow`) and `SAJToSACTransformStream` (streaming top-level JSON arrays and NDJSON row-by-row into SAC events; `@simple-api-stream/json` declared as an optional peer dependency).
- `@simple-api-stream/xml`:
  - Added `SAXToObjectTransformStream<T>` (reconstructing lightweight plain-object `XMLDocumentNode` ASTs with `mapDocument`, `ignoreWhitespaceText`, `ignoreComments`, and `skip`), `ObjectToSAXTransformStream<T>` (converting `XMLNode` ASTs or mapped values back to SAX events), `SAXToDOMTransformStream<T>` (constructing DOM `Document` / `DocumentFragment` trees via an injected or global `DOMDocumentFactoryLike`), and `DOMToSAXTransformStream` (converting zero-dependency `DOMNodeLike` nodes such as browser DOM / `jsdom` / `@xmldom/xmldom` into SAX events).
  - Added `@simple-api-stream/xml/json` subpath exporting `SAXToSAJTransformStream` (O(depth) streaming SAX → SAJ in lossless `XMLDocumentNode` AST JSON form) and `SAJToSAXTransformStream` (`@simple-api-stream/json` declared as an optional peer dependency).
  - Added `parseXMLResponse<T>` helper for streaming XML/`+xml` Fetch `Response` objects.
- `@simple-api-stream/toml`: Added `ObjectToSATTransformStream<T>` (with `makeDocument`, `unSupported`, `Date` → `offsetDateTime`, nested `[table]` / `[[arrayTable]]` ordering, inline tables, and circular reference detection), `SAJToSATTransformStream` (exported from `@simple-api-stream/toml/json` alongside `SATToSAJTransformStream`, which now also accepts `{ makeDocument?: boolean }`), and `parseTOMLResponse<T>` helper.
- `@simple-api-stream/sse`: Added new streaming Server-Sent Events (`text/event-stream`) package with `SSETextToEventTransformStream`, `SSEEventToTextTransformStream`, `parseSSEResponse<T>` (supporting `mapMessage` + `skip`, `comments`, `stripBom`, and `flushIncomplete`), and `events` / `eventInterfaces` / `streams` namespaces.

## [1.1.0] - 2026-11-24

**Added**:

- `@simple-api-stream/core`: Added `CommentEvent` and `CommentSAEventInterface` (`name: "comment"`, `comment: string`) as shared comment event contracts across packages.
- `@simple-api-stream/csv`: Added new streaming CSV (SAC = Simple API for CSV) package with `CSVTextToSACTransformStream`, `CSVTextToSACEventWritableStream`, `SACToCSVTextTransformStream`, `ResolveToSACReadableStream`, and `CSVTextToSACParser` (supporting `header?: boolean | string[]`, `delimiter`, `quote`, `skipDocument`, `skipEmptyLines`, `stripBom`, `quotePolicy`, and `summarize`).
- `@simple-api-stream/json`:
  - Added `CommentEvent` (extending `@simple-api-stream/core`'s `CommentEvent`) and `CommentSAJEventInterface` (`name: "comment"`, `comment: string`, `style?: "line" | "block"`), `onComment` on `SAJHandler`, and `comment()` on `SAJResolver` / `ResolveToSAJReadableStream`.
  - Added `allowComments` and `allowTrailingCommas` options (both default to `false`) to `JSONTextToSAJParser`, `JSONTextToSAJTransformStream`, and `JSONTextToSAJEventWritableStream` for opt-in JSONC parsing.
  - Added `comments` option (defaults to `false`) to `SAJToJSONTextTransformStream` to optionally serialize `comment` events, and updated `SAJToObjectTransformStream` to ignore `comment` events.
- `@simple-api-stream/toml`:
  - Added new streaming TOML (SAT = Simple API for TOML) package with `TOMLTextToSATTransformStream`, `TOMLTextToSATEventWritableStream`, `SATToTOMLTextTransformStream`, `SATToObjectTransformStream`, `ResolveToSATReadableStream`, and `TOMLTextToSATParser`.
  - Added `@simple-api-stream/toml/json` subpath exporting `SATToSAJTransformStream` to convert SAT events into SAJ events (`@simple-api-stream/json` declared as an optional peer dependency).

**Changed**:

- **All packages**:
  - Added English JSDoc comments to exported declarations (classes, interfaces, types, and utility functions), public class methods/accessors (excluding constructors), and interface methods/callback properties across all packages.
  - Configured `prepack` / `postpack` scripts to bundle the root `CHANGELOG.md` into published package tarballs without dirtying the working tree.
  - Expanded test suites across `@simple-api-stream/csv`, `@simple-api-stream/json`, and `@simple-api-stream/toml` (reaching 100% coverage across the monorepo) and removed unused `assertIsTrue` utilities from `csv` and `toml`.

## [1.0.1] - 2026-11-20

**Added**:

- `@simple-api-stream/core`: Added `ErrorEvent` and `ErrorSAEventInterface` for representing parse errors as stream events.
- `@simple-api-stream/json`: Added `multiple: "json-seq"` and `errorToEvent` options to `JSONTextToSAJParser`, `JSONTextToSAJTransformStream`, and `JSONTextToSAJEventWritableStream` to parse RFC 7464 JSON text sequences (`\x1E` Record Separator delimited) and optionally emit `ErrorEvent` to recover at the next record.
- `@simple-api-stream/xml`: Added `multiple` option (`boolean`, defaults to `true`; planned to change default to `false` in a future version) to `XMLTextToSAXParser`, `XMLTextToSAXTransformStream`, and `XMLTextToSAXEventWritableStream` to optionally reject multiple root elements when `multiple: false`.

## [1.0.0] - 2026-11-20

**Added**:

- Initial release as an npm workspaces monorepo shipping ESM-only packages (targeting Node.js `>= 24`, also directly `require()`-able via `require(esm)`), with TypeScript declarations, `"sideEffects": false`, and zero external runtime dependencies:
  - `@simple-api-stream/core` — Core event base classes and parser interfaces.
  - `@simple-api-stream/json` — Streaming JSON (SAJ) utilities.
  - `@simple-api-stream/xml` — Streaming XML (SAX) utilities.
- Streaming JSON utilities (SAJ: Simple API for JSON):
  - `JSONTextToSAJEventWritableStream` — Executes SAJ events on a custom handler (`skipDocument`, `multiple`, and parse debug hooks `onParseBefore` / `onParseAfter` / `onParseLoopBefore` / `onParseLoopAfter`).
  - `JSONTextToSAJTransformStream` — Emits typed SAJ event objects from RFC 8259 JSON text with bounded streaming buffer (`skipDocument`, `multiple`, and parse debug hooks).
  - `ResolveToSAJReadableStream` — Programmatically resolves SAJ events (with idempotent `close()` and cancel-safe `Symbol.dispose` support).
  - `SAJToObjectTransformStream<T>` — Converts SAJ events into JavaScript values (`multiple`, `startDocument` / `endDocument` support, safe `Reflect.defineProperty` assignment).
  - `ObjectToSAJTransformStream<T>` — Converts JavaScript values (including `toJSON()`, general iterables such as `Set`, and async iterables) into SAJ events (`makeDocument`, `unSupported` options; circular reference detection and non-finite number handling).
  - `SAJToJSONTextTransformStream` — Serializes SAJ events back into valid JSON text (`summarize`, `indent`, `lineBreak` options, object key/value transition validation, non-finite number rejection, and incomplete structure validation on flush).
- Streaming XML utilities (SAX: Simple API for XML):
  - `XMLTextToSAXEventWritableStream` — Executes SAX events on a custom handler (`skipDocument` option).
  - `XMLTextToSAXTransformStream` — Emits typed SAX event objects from XML text with Unicode tag/attribute names, quoted `>` handling, tag nesting/unclosed element validation, safe numeric & HTML5 entity unescaping, and verbatim comments (`skipDocument` option).
  - `ResolveToSAXReadableStream` — Programmatically resolves SAX events (with idempotent `close()` and cancel-safe `Symbol.dispose` support).
  - `SAXToXMLTextTransformStream` — Converts SAX events back to XML text (`indent`, `lineBreak`, `summarize` options, delimiter validation for CDATA/comment/PI).
- Consistent `TransformStream` error propagation on both readable and writable sides, with minify-safe explicit state names in `status.state` and error snapshots.
- Documentation:
  - Architecture overview, feature matrix, usage examples, option tables, event format references, error classes, and subpath export guide in `README.md`.

[Unreleased]: https://github.com/simple-api-stream/simple-api-stream/compare/v2.2.1...HEAD
[2.2.1]: https://github.com/simple-api-stream/simple-api-stream/compare/v2.2.0...v2.2.1
[2.2.0]: https://github.com/simple-api-stream/simple-api-stream/compare/v2.1.1...v2.2.0
[2.1.1]: https://github.com/simple-api-stream/simple-api-stream/compare/v2.1.0...v2.1.1
[2.1.0]: https://github.com/simple-api-stream/simple-api-stream/compare/v2.0.1...v2.1.0
[2.0.1]: https://github.com/simple-api-stream/simple-api-stream/compare/v2.0.0...v2.0.1
[2.0.0]: https://github.com/simple-api-stream/simple-api-stream/compare/v1.3.0...v2.0.0
[1.3.0]: https://github.com/simple-api-stream/simple-api-stream/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/simple-api-stream/simple-api-stream/compare/v1.1.1...v1.2.0
[1.1.1]: https://github.com/simple-api-stream/simple-api-stream/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/simple-api-stream/simple-api-stream/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/simple-api-stream/simple-api-stream/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/simple-api-stream/simple-api-stream/releases/tag/v1.0.0
