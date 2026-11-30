import type {
  AliasSAYEventInterface,
  CommentSAYEventInterface,
  EndArraySAYEventInterface,
  EndDocumentSAYEventInterface,
  EndMapSAYEventInterface,
  KeySAYEventInterface,
  ScalarSAYEventInterface,
  StartArraySAYEventInterface,
  StartDocumentSAYEventInterface,
  StartMapSAYEventInterface,
} from "../event-interface/index.js";

/**
 * Callback interface for consuming SAY (Simple API for YAML) events.
 */
export interface SAYHandler {
  onStartDocument: (arg: StartDocumentSAYEventInterface) => void
  onEndDocument: (arg: EndDocumentSAYEventInterface) => void
  onComment: (arg: CommentSAYEventInterface) => void
  onStartMap: (arg: StartMapSAYEventInterface) => void
  onEndMap: (arg: EndMapSAYEventInterface) => void
  onStartArray: (arg: StartArraySAYEventInterface) => void
  onEndArray: (arg: EndArraySAYEventInterface) => void
  onKey: (arg: KeySAYEventInterface) => void
  onScalar: (arg: ScalarSAYEventInterface) => void
  onAlias: (arg: AliasSAYEventInterface) => void
  onError: (err: unknown) => void
}
