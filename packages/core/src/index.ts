export {
  /** @deprecated Internal event class; will be removed from public exports in a future major release. Use `CommentSAEventInterface` instead. */
  CommentEvent,
  /** @deprecated Internal event class; will be removed from public exports in a future major release. Use `EndDocumentSAEventInterface` instead. */
  EndDocumentEvent,
  /** @deprecated Internal event class; will be removed from public exports in a future major release. Use `ErrorSAEventInterface` instead. */
  ErrorEvent,
  /** @deprecated Internal event name constant; will be removed from public exports in a future major release. */
  SA_COMMENT_EVENT_TYPE,
  /** @deprecated Internal event name constant; will be removed from public exports in a future major release. */
  SA_END_DOCUMENT_EVENT_TYPE,
  /** @deprecated Internal event name constant; will be removed from public exports in a future major release. */
  SA_ERROR_EVENT_TYPE,
  /** @deprecated Internal event name constant; will be removed from public exports in a future major release. */
  SA_START_DOCUMENT_EVENT_TYPE,
  /** @deprecated Internal event base class; will be removed from public exports in a future major release. */
  SAEvent,
  /** @deprecated Internal event class; will be removed from public exports in a future major release. Use `StartDocumentSAEventInterface` instead. */
  StartDocumentEvent,
} from "./event/index.js";
export type * from "./event-interface/index.js";
export type * from "./interface/index.js";
export * from "./responseToTextStream.js";
