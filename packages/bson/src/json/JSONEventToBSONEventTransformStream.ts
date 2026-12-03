import type { StreamEvent as SAJEvent } from "@simple-api-stream/json";
import {
  EndArrayEvent,
  EndDocumentEvent,
  EndMapEvent,
  KeyEvent,
  StartArrayEvent,
  StartDocumentEvent,
  StartMapEvent,
  ValueBooleanEvent,
  ValueDoubleEvent,
  ValueInt32Event,
  ValueNullEvent,
  ValueStringEvent,
} from "../event/index.js";
import type { SABEventInterface } from "../event-interface/index.js";

const INT32_MIN = -2147483648;
const INT32_MAX = 2147483647;

/**
 * Streams SAJ (JSON) events into SAB (BSON) events in O(1) memory.
 */
export class JSONEventToBSONEventTransformStream extends TransformStream<SAJEvent, SABEventInterface> {
  constructor() {
    super({
      transform(event, controller) {
        switch (event.name) {
          case "startDocument":
            controller.enqueue(new StartDocumentEvent());
            break;
          case "endDocument":
            controller.enqueue(new EndDocumentEvent());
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
            if (event.type === "string") {
              controller.enqueue(new ValueStringEvent(event.value));
            }
            else if (event.type === "boolean") {
              controller.enqueue(new ValueBooleanEvent(event.value));
            }
            else if (event.type === "null") {
              controller.enqueue(new ValueNullEvent());
            }
            else if (
              Number.isInteger(event.value)
              && !Object.is(event.value, -0)
              && event.value >= INT32_MIN
              && event.value <= INT32_MAX
            ) {
              controller.enqueue(new ValueInt32Event(event.value));
            }
            else {
              controller.enqueue(new ValueDoubleEvent(event.value));
            }
            break;
          case "comment":
            break;
        }
      },
    });
  }
}
