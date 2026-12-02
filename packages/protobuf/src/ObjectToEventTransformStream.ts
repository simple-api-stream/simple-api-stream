import {
  EndDocumentEvent,
  EndGroupEvent,
  EndMessageEvent,
  FieldFixed32Event,
  FieldFixed64Event,
  FieldLengthDelimitedEvent,
  FieldVarintEvent,
  StartDocumentEvent,
  StartGroupEvent,
  StartMessageEvent,
} from "./event/index.js";
import type { SAPBEventInterface } from "./event-interface/index.js";
import type { ProtobufField, ProtobufMessage } from "./EventToObjectTransformStream.js";
import { PROTOBUF_WIRE_TYPE } from "./wire.js";

/**
 * Converts `ProtobufMessage` objects into a stream of SAPB wire-format events.
 */
export class ObjectToEventTransformStream<T extends ProtobufMessage = ProtobufMessage>
  extends TransformStream<T, SAPBEventInterface> {
  constructor() {
    const emitFields = (
      fields: ProtobufField[],
      controller: TransformStreamDefaultController<SAPBEventInterface>,
    ): void => {
      for (const field of fields) {
        switch (field.wireType) {
          case PROTOBUF_WIRE_TYPE.VARINT:
            controller.enqueue(new FieldVarintEvent(field.fieldNumber, field.value));
            break;
          case PROTOBUF_WIRE_TYPE.I64:
            controller.enqueue(new FieldFixed64Event(field.fieldNumber, field.value));
            break;
          case PROTOBUF_WIRE_TYPE.LEN:
            controller.enqueue(new FieldLengthDelimitedEvent(field.fieldNumber, field.value));
            break;
          case PROTOBUF_WIRE_TYPE.I32:
            controller.enqueue(new FieldFixed32Event(field.fieldNumber, field.value));
            break;
          case PROTOBUF_WIRE_TYPE.SGROUP:
            controller.enqueue(new StartGroupEvent(field.fieldNumber));
            emitFields(field.fields, controller);
            controller.enqueue(new EndGroupEvent(field.fieldNumber));
            break;
        }
      }
    };

    super({
      transform(message, controller) {
        controller.enqueue(new StartDocumentEvent());
        controller.enqueue(new StartMessageEvent());
        emitFields(message.fields, controller);
        controller.enqueue(new EndMessageEvent());
        controller.enqueue(new EndDocumentEvent());
      },
    });
  }
}
