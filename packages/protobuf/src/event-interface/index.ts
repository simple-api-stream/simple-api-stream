import type {
  EndDocumentSAEventInterface,
  StartDocumentSAEventInterface,
} from "@simple-api-stream/core";

export type StartDocumentSAPBEventInterface = StartDocumentSAEventInterface<"protobuf">;
export type EndDocumentSAPBEventInterface = EndDocumentSAEventInterface;

export interface StartMessageSAPBEventInterface {
  name: "startMessage"
}

export interface EndMessageSAPBEventInterface {
  name: "endMessage"
}

export interface FieldVarintSAPBEventInterface {
  name: "fieldVarint"
  fieldNumber: number
  value: bigint
}

export interface FieldFixed64SAPBEventInterface {
  name: "fieldFixed64"
  fieldNumber: number
  value: Uint8Array<ArrayBuffer>
}

export interface FieldLengthDelimitedSAPBEventInterface {
  name: "fieldLengthDelimited"
  fieldNumber: number
  value: Uint8Array<ArrayBuffer>
}

export interface FieldFixed32SAPBEventInterface {
  name: "fieldFixed32"
  fieldNumber: number
  value: Uint8Array<ArrayBuffer>
}

export interface StartGroupSAPBEventInterface {
  name: "startGroup"
  fieldNumber: number
}

export interface EndGroupSAPBEventInterface {
  name: "endGroup"
  fieldNumber: number
}

export type SAPBEventInterface =
  | StartDocumentSAPBEventInterface
  | EndDocumentSAPBEventInterface
  | StartMessageSAPBEventInterface
  | EndMessageSAPBEventInterface
  | FieldVarintSAPBEventInterface
  | FieldFixed64SAPBEventInterface
  | FieldLengthDelimitedSAPBEventInterface
  | FieldFixed32SAPBEventInterface
  | StartGroupSAPBEventInterface
  | EndGroupSAPBEventInterface;
