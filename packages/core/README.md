# @simple-api-stream/core

Shared event interfaces, a parser interface, and Fetch `Response` / `Request` helpers for the `simple-api-stream` package family.

## Installation

```bash
npm install @simple-api-stream/core
```

Requires Node.js **>= 24** or any runtime supporting Web Streams and async iteration of `ReadableStream`.

## Exports

### `@simple-api-stream/core`

- Event interfaces (types): `StartDocumentSAEventInterface`, `EndDocumentSAEventInterface`, `ErrorSAEventInterface`, `CommentSAEventInterface`
- Parser interface (type): `SimpleApiParser<T>`
- Fetch `Response` / `Request` helpers: `responseToByteStream`, `responseToTextStream`, `ResponseStreamError`, `parseMediaType`, `extractCharset`, and types `ResponseLike`, `ResponseToByteStreamOptions`, `ResponseToTextStreamOptions`, `ContentTypeMatcher`
- Deprecated event classes and event type constants: `SAEvent`, `StartDocumentEvent`, `EndDocumentEvent`, `ErrorEvent`, `CommentEvent`, `SA_START_DOCUMENT_EVENT_TYPE`, `SA_END_DOCUMENT_EVENT_TYPE`, `SA_ERROR_EVENT_TYPE`, `SA_COMMENT_EVENT_TYPE` — these internal event classes and constants are deprecated since v2.2.0 and will be removed from the public exports in a future major release. For the event classes, use the corresponding `*SAEventInterface` types (`StartDocumentSAEventInterface`, `EndDocumentSAEventInterface`, `ErrorSAEventInterface`, `CommentSAEventInterface`) instead.

For full documentation and usage examples, see the [root README](../../README.md).

## See Also

- [WHATWG Streams Standard](https://streams.spec.whatwg.org/)
- [WHATWG Fetch Standard](https://fetch.spec.whatwg.org/)
- [WHATWG Encoding Standard](https://encoding.spec.whatwg.org/)
- [RFC 9110 — HTTP Semantics (`Content-Type`)](https://datatracker.ietf.org/doc/html/rfc9110#name-content-type)

## License

[MIT](./LICENSE)
