import type { CdataEvent, CommentEvent, XMLStylesheetDeclarationEvent, EndElementEvent, StartElementEvent, TextEvent, XMLDeclarationEvent, DoctypePublicEvent, DoctypeSimpleEvent, DoctypeSystemEvent, ProcessingInstructionEvent, StartDocumentEvent, EndDocumentEvent } from "../event/index.js";
/**
 * Imperative builder interface for emitting SAX (Simple API for XML) events.
 */
export interface SAXResolver {
  /**
   * Emits a CDATA section event.
   * @param args Constructor arguments for `CdataEvent`.
   */
  cdata(...args: ConstructorParameters<typeof CdataEvent>): void
  /**
   * Emits a comment event.
   * @param args Constructor arguments for `CommentEvent`.
   */
  comment(...args: ConstructorParameters<typeof CommentEvent>): void
  /**
   * Emits a DOCTYPE declaration event.
   * @param args Constructor arguments for `DoctypePublicEvent`, `DoctypeSimpleEvent`, or `DoctypeSystemEvent`.
   */
  doctype(...args: ConstructorParameters<typeof DoctypePublicEvent | typeof DoctypeSimpleEvent | typeof DoctypeSystemEvent>): void
  /**
   * Emits an end-element event.
   * @param args Constructor arguments for `EndElementEvent`.
   */
  endElement(...args: ConstructorParameters<typeof EndElementEvent>): void
  /**
   * Emits a start-element event.
   * @param args Constructor arguments for `StartElementEvent`.
   */
  startElement(...args: ConstructorParameters<typeof StartElementEvent>): void
  /**
   * Emits a text node event.
   * @param args Constructor arguments for `TextEvent`.
   */
  text(...args: ConstructorParameters<typeof TextEvent>): void
  /**
   * Emits a processing instruction event (including XML and stylesheet declarations).
   * @param args Constructor arguments for `ProcessingInstructionEvent`, `XMLDeclarationEvent`, or `XMLStylesheetDeclarationEvent`.
   */
  processingInstruction(...args: ConstructorParameters<typeof ProcessingInstructionEvent | typeof XMLDeclarationEvent | typeof XMLStylesheetDeclarationEvent>): void
  /**
   * Emits a start-document event.
   * @param args Constructor arguments for `StartDocumentEvent`.
   */
  startDocument(...args: ConstructorParameters<typeof StartDocumentEvent>): void
  /**
   * Emits an end-document event.
   * @param args Constructor arguments for `EndDocumentEvent`.
   */
  endDocument(...args: ConstructorParameters<typeof EndDocumentEvent>): void
}
