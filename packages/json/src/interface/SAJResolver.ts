import type { CommentEvent, EndArrayEvent, EndDocumentEvent, EndMapEvent, KeyEvent, StartArrayEvent, StartDocumentEvent, StartMapEvent, ValueEvent } from "../event/index.js";

/**
 * Imperative builder interface for emitting SAJ (Simple API for JSON) events.
 */
export interface SAJResolver {
  /**
   * Emits a start-map event.
   * @param args Constructor arguments for `StartMapEvent`.
   */
  startMap(...args: ConstructorParameters<typeof StartMapEvent>): void
  /**
   * Emits an end-map event.
   * @param args Constructor arguments for `EndMapEvent`.
   */
  endMap(...args: ConstructorParameters<typeof EndMapEvent>): void
  /**
   * Emits a start-array event.
   * @param args Constructor arguments for `StartArrayEvent`.
   */
  startArray(...args: ConstructorParameters<typeof StartArrayEvent>): void
  /**
   * Emits an end-array event.
   * @param args Constructor arguments for `EndArrayEvent`.
   */
  endArray(...args: ConstructorParameters<typeof EndArrayEvent>): void
  /**
   * Emits an object property key event.
   * @param args Constructor arguments for `KeyEvent`.
   */
  key(...args: ConstructorParameters<typeof KeyEvent>): void
  /**
   * Emits a typed JSON primitive value event.
   * @param args Constructor arguments for `ValueEvent`.
   */
  value<T extends "string" | "number" | "null" | "boolean">(...args: ConstructorParameters<typeof ValueEvent<T>>): void
  /**
   * Emits a JSONC comment event.
   * @param args Constructor arguments for `CommentEvent`.
   */
  comment(...args: ConstructorParameters<typeof CommentEvent>): void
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
