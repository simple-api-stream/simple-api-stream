import type {
  ArrayTableEvent,
  CommentEvent,
  EndArrayEvent,
  EndDocumentEvent,
  EndInlineTableEvent,
  KeyEvent,
  StartArrayEvent,
  StartDocumentEvent,
  StartInlineTableEvent,
  TableEvent,
  ValueEvent,
} from "../event/index.js";
import type { ValueType } from "../event-interface/index.js";

/**
 * Imperative builder interface for emitting SAT (Simple API for TOML) events.
 */
export interface SATResolver {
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
   * Emits a comment event.
   * @param args Constructor arguments forwarded to `CommentEvent`.
   */
  comment(...args: ConstructorParameters<typeof CommentEvent>): void
  /**
   * Emits a standard table header (`[a.b]`) event.
   * @param args Constructor arguments forwarded to `TableEvent`.
   */
  table(...args: ConstructorParameters<typeof TableEvent>): void
  /**
   * Emits an array-of-tables header (`[[a.b]]`) event.
   * @param args Constructor arguments forwarded to `ArrayTableEvent`.
   */
  arrayTable(...args: ConstructorParameters<typeof ArrayTableEvent>): void
  /**
   * Emits a key or dotted key event.
   * @param args Constructor arguments forwarded to `KeyEvent`.
   */
  key(...args: ConstructorParameters<typeof KeyEvent>): void
  /**
   * Emits a start-inline-table event.
   * @param args Constructor arguments forwarded to `StartInlineTableEvent`.
   */
  startInlineTable(...args: ConstructorParameters<typeof StartInlineTableEvent>): void
  /**
   * Emits an end-inline-table event.
   * @param args Constructor arguments forwarded to `EndInlineTableEvent`.
   */
  endInlineTable(...args: ConstructorParameters<typeof EndInlineTableEvent>): void
  /**
   * Emits a start-array event.
   * @param args Constructor arguments forwarded to `StartArrayEvent`.
   */
  startArray(...args: ConstructorParameters<typeof StartArrayEvent>): void
  /**
   * Emits an end-array event.
   * @param args Constructor arguments forwarded to `EndArrayEvent`.
   */
  endArray(...args: ConstructorParameters<typeof EndArrayEvent>): void
  /**
   * Emits a typed TOML primitive value event.
   * @param args Constructor arguments forwarded to `ValueEvent`.
   */
  value<VT extends ValueType>(...args: ConstructorParameters<typeof ValueEvent<VT>>): void
}
