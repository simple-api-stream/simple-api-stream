import type { SAPBEventInterface } from "./event-interface/index.js";
import { PROTOBUF_WIRE_TYPE } from "./wire.js";

/**
 * A single schema-less Protobuf wire-format field entry.
 */
export type ProtobufField =
  | { fieldNumber: number, wireType: typeof PROTOBUF_WIRE_TYPE.VARINT, value: bigint }
  | { fieldNumber: number, wireType: typeof PROTOBUF_WIRE_TYPE.I64, value: Uint8Array<ArrayBuffer> }
  | { fieldNumber: number, wireType: typeof PROTOBUF_WIRE_TYPE.LEN, value: Uint8Array<ArrayBuffer> }
  | { fieldNumber: number, wireType: typeof PROTOBUF_WIRE_TYPE.I32, value: Uint8Array<ArrayBuffer> }
  | { fieldNumber: number, wireType: typeof PROTOBUF_WIRE_TYPE.SGROUP, fields: ProtobufField[] };

/**
 * Schema-less wire-level representation of a Protobuf message preserving field order and wire types.
 */
export type ProtobufMessage = {
  fields: ProtobufField[]
};

/**
 * Reconstructs `ProtobufMessage` objects from a stream of SAPB wire-format events.
 */
export class EventToObjectTransformStream<T = ProtobufMessage>
  extends TransformStream<SAPBEventInterface, T> {
  constructor() {
    const stack: ProtobufField[][] = [];

    const currentFields = (): ProtobufField[] => {
      if (stack.length === 0) {
        stack.push([]);
      }
      return stack[stack.length - 1];
    };

    super({
      transform(event, controller) {
        switch (event.name) {
          case "startDocument":
          case "endDocument":
            break;

          case "startMessage":
            stack.length = 0;
            stack.push([]);
            break;

          case "endMessage": {
            const root = stack.pop() ?? [];
            stack.length = 0;
            controller.enqueue({ fields: root } as T);
            break;
          }

          case "fieldVarint":
            currentFields().push({
              fieldNumber: event.fieldNumber,
              wireType: PROTOBUF_WIRE_TYPE.VARINT,
              value: event.value,
            });
            break;

          case "fieldFixed64":
            currentFields().push({
              fieldNumber: event.fieldNumber,
              wireType: PROTOBUF_WIRE_TYPE.I64,
              value: event.value,
            });
            break;

          case "fieldLengthDelimited":
            currentFields().push({
              fieldNumber: event.fieldNumber,
              wireType: PROTOBUF_WIRE_TYPE.LEN,
              value: event.value,
            });
            break;

          case "fieldFixed32":
            currentFields().push({
              fieldNumber: event.fieldNumber,
              wireType: PROTOBUF_WIRE_TYPE.I32,
              value: event.value,
            });
            break;

          case "startGroup": {
            const groupFields: ProtobufField[] = [];
            currentFields().push({
              fieldNumber: event.fieldNumber,
              wireType: PROTOBUF_WIRE_TYPE.SGROUP,
              fields: groupFields,
            });
            stack.push(groupFields);
            break;
          }

          case "endGroup":
            if (stack.length > 1) {
              stack.pop();
            }
            break;
        }
      },
    });
  }
}
