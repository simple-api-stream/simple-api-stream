import {
  EndDocumentEvent as BaseEndDocumentEvent,
  SAEvent,
  StartDocumentEvent as BaseStartDocumentEvent,
} from "@simple-api-stream/core";
import type {
  EndDocumentSAPBEventInterface,
  EndGroupSAPBEventInterface,
  EndMessageSAPBEventInterface,
  FieldFixed32SAPBEventInterface,
  FieldFixed64SAPBEventInterface,
  FieldLengthDelimitedSAPBEventInterface,
  FieldVarintSAPBEventInterface,
  SAPBEventInterface,
  StartDocumentSAPBEventInterface,
  StartGroupSAPBEventInterface,
  StartMessageSAPBEventInterface,
} from "../event-interface/index.js";

export const PROTOBUF_DOCUMENT_KIND = "protobuf";

export class SAPBEvent<T extends SAPBEventInterface["name"]> extends SAEvent<T> {}

export class StartDocumentEvent
  extends BaseStartDocumentEvent<typeof PROTOBUF_DOCUMENT_KIND>
  implements StartDocumentSAPBEventInterface {
  constructor() {
    super(PROTOBUF_DOCUMENT_KIND);
  }
}

export class EndDocumentEvent extends BaseEndDocumentEvent implements EndDocumentSAPBEventInterface {}

export class StartMessageEvent extends SAPBEvent<"startMessage"> implements StartMessageSAPBEventInterface {
  constructor() {
    super("startMessage");
  }
}

export class EndMessageEvent extends SAPBEvent<"endMessage"> implements EndMessageSAPBEventInterface {
  constructor() {
    super("endMessage");
  }
}

export class FieldVarintEvent extends SAPBEvent<"fieldVarint"> implements FieldVarintSAPBEventInterface {
  fieldNumber: number;
  value: bigint;

  constructor(fieldNumber: number, value: bigint) {
    super("fieldVarint");
    this.fieldNumber = fieldNumber;
    this.value = value;
  }
}

export class FieldFixed64Event extends SAPBEvent<"fieldFixed64"> implements FieldFixed64SAPBEventInterface {
  fieldNumber: number;
  value: Uint8Array<ArrayBuffer>;

  constructor(fieldNumber: number, value: Uint8Array) {
    super("fieldFixed64");
    this.fieldNumber = fieldNumber;
    const copy = new Uint8Array(new ArrayBuffer(value.byteLength));
    copy.set(value);
    this.value = copy;
  }
}

export class FieldLengthDelimitedEvent
  extends SAPBEvent<"fieldLengthDelimited">
  implements FieldLengthDelimitedSAPBEventInterface {
  fieldNumber: number;
  value: Uint8Array<ArrayBuffer>;

  constructor(fieldNumber: number, value: Uint8Array) {
    super("fieldLengthDelimited");
    this.fieldNumber = fieldNumber;
    const copy = new Uint8Array(new ArrayBuffer(value.byteLength));
    copy.set(value);
    this.value = copy;
  }
}

export class FieldFixed32Event extends SAPBEvent<"fieldFixed32"> implements FieldFixed32SAPBEventInterface {
  fieldNumber: number;
  value: Uint8Array<ArrayBuffer>;

  constructor(fieldNumber: number, value: Uint8Array) {
    super("fieldFixed32");
    this.fieldNumber = fieldNumber;
    const copy = new Uint8Array(new ArrayBuffer(value.byteLength));
    copy.set(value);
    this.value = copy;
  }
}

export class StartGroupEvent extends SAPBEvent<"startGroup"> implements StartGroupSAPBEventInterface {
  fieldNumber: number;

  constructor(fieldNumber: number) {
    super("startGroup");
    this.fieldNumber = fieldNumber;
  }
}

export class EndGroupEvent extends SAPBEvent<"endGroup"> implements EndGroupSAPBEventInterface {
  fieldNumber: number;

  constructor(fieldNumber: number) {
    super("endGroup");
    this.fieldNumber = fieldNumber;
  }
}
