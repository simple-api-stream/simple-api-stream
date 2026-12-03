import type {
  CommentEvent,
  EndDocumentEvent,
  EntryEvent,
  SectionEvent,
  StartDocumentEvent,
} from "../event/index.js";

/**
 * Imperative builder interface for emitting SAI (Simple API for INI) events.
 */
export interface SAIResolver {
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
   * Emits a section header (`[section]`) event.
   * @param args Constructor arguments forwarded to `SectionEvent`.
   */
  section(...args: ConstructorParameters<typeof SectionEvent>): void
  /**
   * Emits a key-value entry (`key = value`) event.
   * @param args Constructor arguments forwarded to `EntryEvent`.
   */
  entry(...args: ConstructorParameters<typeof EntryEvent>): void
}
