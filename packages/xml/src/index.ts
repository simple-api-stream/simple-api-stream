export type {
  CdataSAXEventInterface as CdataEvent,
  CommentSAXEventInterface as CommentEvent,
  DoctypeSAXEventBaseInterface as DoctypeBaseEvent,
  DoctypeSAXEventInterface as DoctypeEvent,
  DoctypeSAXEventPublicInterface as DoctypePublicEvent,
  DoctypeSAXEventSimpleInterface as DoctypeSimpleEvent,
  DoctypeSAXEventSystemInterface as DoctypeSystemEvent,
  EndDocumentSAXEventInterface as EndDocumentEvent,
  EndElementSAXEventInterface as EndElementEvent,
  ProcessingInstructionSAXEventInterface as ProcessingInstructionEvent,
  SAXEventInterface as StreamEvent,
  StartDocumentSAXEventInterface as StartDocumentEvent,
  StartElementSAXEventInterface as StartElementEvent,
  TextSAXEventInterface as TextEvent,
  XMLStylesheetDeclarationSAXEventInterface as XMLStylesheetDeclarationEvent,
  XMLdeclarationSAXEventInterface as XMLDeclarationEvent,
} from "./event-interface/index.js";

export type {
  SAXHandler as EventHandler,
  SAXResolver as EventResolver,
} from "./interface/index.js";

export {
  DOMToEventTransformStream,
  DOMToEventTransformStreamError,
  type DOMAttrLike,
  type DOMNodeLike,
  type DOMToEventTransformStreamOptions,
} from "./DOMToEventTransformStream.js";
export {
  EventToDOMTransformStream,
  EventToDOMTransformStreamError,
  type DOMDocumentFactoryLike,
  type DOMDocumentImplementationLike,
  type DOMMutableElementLike,
  type DOMMutableNodeLike,
  type EventToDOMTransformStreamOptions,
} from "./EventToDOMTransformStream.js";
export {
  EventToObjectTransformStream,
  EventToObjectTransformStreamError,
  type EventToObjectDocumentContext,
  type EventToObjectDocumentMapper,
  type EventToObjectTransformStreamOptions,
} from "./EventToObjectTransformStream.js";
export {
  EventToTextTransformStream,
  EventToTextTransformStreamError,
  type EventToTextTransformStreamOptions,
} from "./EventToTextTransformStream.js";
export {
  ObjectToEventTransformStream,
  ObjectToEventTransformStreamError,
  type ObjectToEventNodeContext,
  type ObjectToEventNodeMapper,
  type ObjectToEventTransformStreamOptions,
} from "./ObjectToEventTransformStream.js";
export {
  ResolveToEventReadableStream,
  ResolveToEventReadableStreamError,
} from "./ResolveToEventReadableStream.js";
export {
  TextToEventParser,
  TextToEventParserError,
} from "./TextToEventParser.js";
export { TextToEventTransformStream } from "./TextToEventTransformStream.js";
export { TextToEventWritableStream } from "./TextToEventWritableStream.js";
export { parseResponse, type ParseResponseOptions } from "./parseResponse.js";
export type {
  XMLCdataNode,
  XMLChildNode,
  XMLCommentNode,
  XMLDoctypeNode,
  XMLDocumentNode,
  XMLElementNode,
  XMLNode,
  XMLProcessingInstructionNode,
  XMLTextNode,
} from "./node.js";
