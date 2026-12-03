import type { StreamEvent as SAJEventInterface } from "@simple-api-stream/json";
import {
  CommentEvent,
  EndDocumentEvent,
  EndMapEvent,
  EndArrayEvent,
  KeyEvent,
  ScalarEvent,
  StartDocumentEvent,
  StartMapEvent,
  StartArrayEvent,
} from "../event/index.js";
import type { SAYEventInterface } from "../event-interface/index.js";

/**
 * Configuration options for `JSONEventToYAMLEventTransformStream`.
 */
export type JSONEventToYAMLEventTransformStreamOptions = {
  /** Convert `startDocument` / `endDocument` events (default: `true`). */
  makeDocument?: boolean
  /** Forward JSONC `comment` events as YAML `comment` events (default: `true`). */
  comments?: boolean
};

/**
 * A `TransformStream` that streams SAJ (Simple API for JSON) events directly into SAY (Simple API for YAML) events without buffering.
 */
export class JSONEventToYAMLEventTransformStream extends TransformStream<SAJEventInterface, SAYEventInterface> {
  /**
   * Creates a new `JSONEventToYAMLEventTransformStream`.
   * @param options Configuration options for document event conversion and comment forwarding.
   */
  constructor(options?: JSONEventToYAMLEventTransformStreamOptions) {
    const makeDocument = options?.makeDocument ?? true;
    const comments = options?.comments ?? true;

    super({
      transform: (event, controller) => {
        switch (event.name) {
          case "startDocument":
            if (makeDocument) {
              controller.enqueue(new StartDocumentEvent());
            }
            break;
          case "endDocument":
            if (makeDocument) {
              controller.enqueue(new EndDocumentEvent());
            }
            break;
          case "comment":
            if (comments) {
              controller.enqueue(new CommentEvent(event.comment));
            }
            break;
          case "startMap":
            controller.enqueue(new StartMapEvent());
            break;
          case "endMap":
            controller.enqueue(new EndMapEvent());
            break;
          case "startArray":
            controller.enqueue(new StartArrayEvent());
            break;
          case "endArray":
            controller.enqueue(new EndArrayEvent());
            break;
          case "key":
            controller.enqueue(new KeyEvent(event.key));
            break;
          case "value":
            switch (event.type) {
              case "null":
                controller.enqueue(new ScalarEvent("null", null).toInterface());
                break;
              case "boolean":
                controller.enqueue(new ScalarEvent("boolean", event.value).toInterface());
                break;
              case "number":
                controller.enqueue(new ScalarEvent("number", event.value).toInterface());
                break;
              case "string":
                controller.enqueue(new ScalarEvent("string", event.value).toInterface());
                break;
            }
            break;
          case "error":
            controller.error(event.error);
            break;
        }
      },
    });
  }
}
