export type {
  EndDocumentMultipartEventInterface as EndDocumentEvent,
  EndPartMultipartEventInterface as EndPartEvent,
  MultipartEventInterface as StreamEvent,
  MultipartResponseEventInterface as ResponseStreamEvent,
  PartBodyMultipartEventInterface as PartBodyEvent,
  PartHeaderMultipartEventInterface as PartHeaderEvent,
  PartResponseMultipartEventInterface as PartResponseEvent,
  StartDocumentMultipartEventInterface as StartDocumentEvent,
  StartPartMultipartEventInterface as StartPartEvent,
} from "./event-interface/index.js";

export {
  /** @deprecated Internal event class; will be removed from public exports in a future major release. Use `EndDocumentEvent` / `ResolveToEventReadableStream` instead. */
  EndDocumentEvent as EndDocumentEventClass,
  /** @deprecated Internal event class; will be removed from public exports in a future major release. Use `EndPartEvent` / `ResolveToEventReadableStream` instead. */
  EndPartEvent as EndPartEventClass,
  MULTIPART_DOCUMENT_KIND,
  /** @deprecated Internal event base class; will be removed from public exports in a future major release. */
  MultipartEvent,
  /** @deprecated Internal event class; will be removed from public exports in a future major release. Use `PartBodyEvent` / `ResolveToEventReadableStream` instead. */
  PartBodyEvent as PartBodyEventClass,
  /** @deprecated Internal event class; will be removed from public exports in a future major release. Use `PartHeaderEvent` / `ResolveToEventReadableStream` instead. */
  PartHeaderEvent as PartHeaderEventClass,
  /** @deprecated Internal event class; will be removed from public exports in a future major release. Use `PartResponseEvent` instead. */
  PartResponseEvent as PartResponseEventClass,
  /** @deprecated Internal event class; will be removed from public exports in a future major release. Use `StartDocumentEvent` / `ResolveToEventReadableStream` instead. */
  StartDocumentEvent as StartDocumentEventClass,
  /** @deprecated Internal event class; will be removed from public exports in a future major release. Use `StartPartEvent` / `ResolveToEventReadableStream` instead. */
  StartPartEvent as StartPartEventClass,
} from "./event/index.js";

export type {
  MultipartBodyInput,
  MultipartHandler as EventHandler,
  MultipartResolver as EventResolver,
  MultipartResolver,
} from "./interface/index.js";

export {
  ResolveToEventReadableStream,
} from "./ResolveToEventReadableStream.js";

export {
  BinaryToEventTransformStream,
  type BinaryToEventTransformStreamOptions,
} from "./BinaryToEventTransformStream.js";
export {
  BinaryToEventWritableStream,
  type BinaryToEventWritableStreamOptions,
} from "./BinaryToEventWritableStream.js";
export {
  EventToResponseTransformStream,
  type EventToResponseTransformStreamOptions,
} from "./EventToResponseTransformStream.js";
export {
  ResponseToEventTransformStream,
  type ResponseToEventInput,
  type ResponseToEventTransformStreamOptions,
} from "./ResponseToEventTransformStream.js";
export {
  EventToBinaryTransformStream,
  type EventToBinaryTransformStreamOptions,
  type SerializableMultipartEvent,
} from "./EventToBinaryTransformStream.js";
export {
  parseResponse,
  type ParseResponseOptions,
} from "./parseResponse.js";
export {
  extractBoundary,
  parseContentDisposition,
  type ContentDisposition,
} from "./utils.js";
