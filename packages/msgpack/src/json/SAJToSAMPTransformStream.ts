import type { eventInterfaces as jsonEventInterfaces } from "@simple-api-stream/json";
import {
  EndArrayEvent,
  EndDocumentEvent,
  EndMapEvent,
  ErrorEvent,
  StartArrayEvent,
  StartDocumentEvent,
  StartMapEvent,
  ValueBooleanEvent,
  ValueFloatEvent,
  ValueIntegerEvent,
  ValueNullEvent,
  ValueStringEvent,
} from "../event/index.js";
import type { SAMPEventInterface } from "../event-interface/index.js";

type SAJEventInterface = jsonEventInterfaces.SAJEventInterface;

/**
 * Configuration options for `SAJToSAMPTransformStream`.
 */
export type SAJToSAMPTransformStreamOptions = {
  /** Forward `startDocument` / `endDocument` events (default: `true`). */
  makeDocument?: boolean
};

/**
 * A `TransformStream` that streams SAJ (Simple API for JSON) events directly into
 * SAMP (Simple API for MessagePack) events in O(1) memory.
 */
export class SAJToSAMPTransformStream extends TransformStream<SAJEventInterface, SAMPEventInterface> {
  constructor(options?: SAJToSAMPTransformStreamOptions) {
    const makeDocument = options?.makeDocument ?? true;

    super({
      transform: (event, controller) => {
        switch (event.name) {
          case "startDocument":
            if (makeDocument) controller.enqueue(new StartDocumentEvent());
            return;
          case "endDocument":
            if (makeDocument) controller.enqueue(new EndDocumentEvent());
            return;
          case "error":
            controller.enqueue(new ErrorEvent(event.error));
            return;
          case "comment":
            // MessagePack has no comment syntax; ignore JSONC comments.
            return;
          case "startArray":
            controller.enqueue(new StartArrayEvent());
            return;
          case "endArray":
            controller.enqueue(new EndArrayEvent());
            return;
          case "startObject":
            controller.enqueue(new StartMapEvent());
            return;
          case "endObject":
            controller.enqueue(new EndMapEvent());
            return;
          case "key":
            controller.enqueue(new ValueStringEvent(event.key));
            return;
          case "value":
            switch (event.type) {
              case "boolean":
                controller.enqueue(new ValueBooleanEvent(event.value));
                return;
              case "null":
                controller.enqueue(new ValueNullEvent());
                return;
              case "string":
                controller.enqueue(new ValueStringEvent(event.value));
                return;
              case "number":
                if (Number.isInteger(event.value) && Number.isSafeInteger(event.value) && !Object.is(event.value, -0)) {
                  controller.enqueue(new ValueIntegerEvent(event.value));
                }
                else {
                  controller.enqueue(new ValueFloatEvent(event.value));
                }
                return;
            }
        }
      },
    });
  }
}
