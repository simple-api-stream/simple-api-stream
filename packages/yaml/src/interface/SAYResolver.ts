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
  startDocument(...args: ConstructorParameters<typeof StartDocumentEvent>): void
  endDocument(...args: ConstructorParameters<typeof EndDocumentEvent>): void
  comment(...args: ConstructorParameters<typeof CommentEvent>): void
  startMap(...args: ConstructorParameters<typeof StartMapEvent>): void
  endMap(...args: ConstructorParameters<typeof EndMapEvent>): void
  startArray(...args: ConstructorParameters<typeof StartArrayEvent>): void
  endArray(...args: ConstructorParameters<typeof EndArrayEvent>): void
  key(...args: ConstructorParameters<typeof KeyEvent>): void
  scalar<VT extends ScalarValueType>(...args: ConstructorParameters<typeof ScalarEvent<VT>>): void
  alias(...args: ConstructorParameters<typeof AliasEvent>): void
}
