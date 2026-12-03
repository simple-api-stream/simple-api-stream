import type {
  ColumnEvent,
  EndDocumentEvent,
  EndHeaderRowEvent,
  EndRecordRowEvent,
  StartDocumentEvent,
  StartHeaderRowEvent,
  StartRecordRowEvent,
} from "../event/index.js";

/**
 * Imperative builder interface for emitting SAC (Simple API for CSV) events.
 */
export interface SACResolver {
  /**
   * Emits a start-document event.
   * @param args Constructor arguments forwarded to `StartDocumentEvent`.
   */
  startDocument(...args: ConstructorParameters<typeof StartDocumentEvent>): void
  /**
   * Emits an end-document event.
   * @param args Constructor arguments forwarded to `EndDocumentEvent`.
   */
  endDocument(...args: ConstructorParameters<typeof EndDocumentEvent>): void
  /**
   * Emits a start-header-row event.
   * @param args Constructor arguments forwarded to `StartHeaderRowEvent`.
   */
  startHeaderRow(...args: ConstructorParameters<typeof StartHeaderRowEvent>): void
  /**
   * Emits an end-header-row event.
   * @param args Constructor arguments forwarded to `EndHeaderRowEvent`.
   */
  endHeaderRow(...args: ConstructorParameters<typeof EndHeaderRowEvent>): void
  /**
   * Emits a start-record-row event.
   * @param args Constructor arguments forwarded to `StartRecordRowEvent`.
   */
  startRecordRow(...args: ConstructorParameters<typeof StartRecordRowEvent>): void
  /**
   * Emits an end-record-row event.
   * @param args Constructor arguments forwarded to `EndRecordRowEvent`.
   */
  endRecordRow(...args: ConstructorParameters<typeof EndRecordRowEvent>): void
  /**
   * Emits a column (cell) event.
   * @param args Constructor arguments forwarded to `ColumnEvent`.
   */
  column(...args: ConstructorParameters<typeof ColumnEvent>): void
}
