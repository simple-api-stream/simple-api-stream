import type {
  EndDocumentSAEventInterface,
  StartDocumentSAEventInterface,
} from "@simple-api-stream/core";

/**
 * Event emitted at the start of a multipart document stream (`kind: "multipart"`).
 */
export interface StartDocumentMultipartEventInterface extends StartDocumentSAEventInterface<"multipart">, AsyncDisposable {}

/**
 * Event emitted at the end of a multipart document stream.
 */
export interface EndDocumentMultipartEventInterface extends EndDocumentSAEventInterface, AsyncDisposable {}

/**
 * Event emitted when a new multipart part begins (after its opening boundary).
 */
export interface StartPartMultipartEventInterface extends AsyncDisposable {
  name: "startPart"
}

/**
 * Event emitted for each header line within a multipart part.
 */
export interface PartHeaderMultipartEventInterface extends AsyncDisposable {
  name: "partHeader"
  key: string
  value: string
}

/**
 * Event emitted for the streaming body of a multipart part.
 * Disposing via `await using` drains any unread bytes up to the next boundary.
 */
export interface PartBodyMultipartEventInterface extends AsyncDisposable {
  name: "partBody"
  body: ReadableStream<Uint8Array<ArrayBuffer>>
}

/**
 * Event emitted after a multipart part's body finishes.
 */
export interface EndPartMultipartEventInterface extends AsyncDisposable {
  name: "endPart"
}

/**
 * Event emitted by `EventToResponseTransformStream` (and `parseResponse` / `parseRequest`)
 * wrapping a part's headers and streaming body as a standard Fetch `Response`.
 * Disposing via `await using` drains any unread bytes up to the next boundary.
 */
export interface PartResponseMultipartEventInterface extends AsyncDisposable {
  name: "partResponse"
  response: Response
  headers: Headers
  fieldName?: string
  filename?: string
  contentType?: string
}

/**
 * Union of all low-level (Type 1) multipart stream events.
 */
export type MultipartEventInterface =
  | StartDocumentMultipartEventInterface
  | StartPartMultipartEventInterface
  | PartHeaderMultipartEventInterface
  | PartBodyMultipartEventInterface
  | EndPartMultipartEventInterface
  | EndDocumentMultipartEventInterface;

/**
 * Union of all Response-level (Type 2) multipart stream events.
 */
export type MultipartResponseEventInterface =
  | StartDocumentMultipartEventInterface
  | PartResponseMultipartEventInterface
  | EndDocumentMultipartEventInterface;
