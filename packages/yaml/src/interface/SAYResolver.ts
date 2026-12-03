import type {
  AliasEvent,
  CommentEvent,
  EndArrayEvent,
  EndDocumentEvent,
  EndMapEvent,
  KeyEvent,
  ScalarEvent,
  StartArrayEvent,
  StartDocumentEvent,
  StartMapEvent,
} from "../event/index.js";
import type { ScalarValueType } from "../event-interface/index.js";

/**
 * Imperative builder interface for emitting SAY (Simple API for YAML) events.
 */
export interface SAYResolver {
  /**
   * Emits a `StartDocumentEvent`.
   * @param args Constructor arguments forwarded to `StartDocumentEvent`.
   */
  startDocument(...args: ConstructorParameters<typeof StartDocumentEvent>): void
  /**
   * Emits an `EndDocumentEvent`.
   * @param args Constructor arguments forwarded to `EndDocumentEvent`.
   */
  endDocument(...args: ConstructorParameters<typeof EndDocumentEvent>): void
  /**
   * Emits a `CommentEvent`.
   * @param args Constructor arguments forwarded to `CommentEvent`.
   */
  comment(...args: ConstructorParameters<typeof CommentEvent>): void
  /**
   * Emits a `StartMapEvent`.
   * @param args Constructor arguments forwarded to `StartMapEvent`.
   */
  startMap(...args: ConstructorParameters<typeof StartMapEvent>): void
  /**
   * Emits an `EndMapEvent`.
   * @param args Constructor arguments forwarded to `EndMapEvent`.
   */
  endMap(...args: ConstructorParameters<typeof EndMapEvent>): void
  /**
   * Emits a `StartArrayEvent`.
   * @param args Constructor arguments forwarded to `StartArrayEvent`.
   */
  startArray(...args: ConstructorParameters<typeof StartArrayEvent>): void
  /**
   * Emits an `EndArrayEvent`.
   * @param args Constructor arguments forwarded to `EndArrayEvent`.
   */
  endArray(...args: ConstructorParameters<typeof EndArrayEvent>): void
  /**
   * Emits a `KeyEvent`.
   * @param args Constructor arguments forwarded to `KeyEvent`.
   */
  key(...args: ConstructorParameters<typeof KeyEvent>): void
  /**
   * Emits a `ScalarEvent`.
   * @param args Constructor arguments forwarded to `ScalarEvent`.
   */
  scalar<VT extends ScalarValueType>(...args: ConstructorParameters<typeof ScalarEvent<VT>>): void
  /**
   * Emits an `AliasEvent`.
   * @param args Constructor arguments forwarded to `AliasEvent`.
   */
  alias(...args: ConstructorParameters<typeof AliasEvent>): void
}
