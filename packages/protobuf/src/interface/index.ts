import type {
  EndDocumentSAPBEventInterface,
  EndGroupSAPBEventInterface,
  EndMessageSAPBEventInterface,
  FieldFixed32SAPBEventInterface,
  FieldFixed64SAPBEventInterface,
  FieldLengthDelimitedSAPBEventInterface,
  FieldVarintSAPBEventInterface,
  StartDocumentSAPBEventInterface,
  StartGroupSAPBEventInterface,
  StartMessageSAPBEventInterface,
} from "../event-interface/index.js";

/**
 * Callback interface for consuming SAPB (Simple API for Protobuf Wire Format) events.
 */
export interface SAPBHandler {
  onStartDocument?: (event: StartDocumentSAPBEventInterface) => void
  onEndDocument?: (event: EndDocumentSAPBEventInterface) => void
  onStartMessage?: (event: StartMessageSAPBEventInterface) => void
  onEndMessage?: (event: EndMessageSAPBEventInterface) => void
  onFieldVarint?: (event: FieldVarintSAPBEventInterface) => void
  onFieldFixed64?: (event: FieldFixed64SAPBEventInterface) => void
  onFieldLengthDelimited?: (event: FieldLengthDelimitedSAPBEventInterface) => void
  onFieldFixed32?: (event: FieldFixed32SAPBEventInterface) => void
  onStartGroup?: (event: StartGroupSAPBEventInterface) => void
  onEndGroup?: (event: EndGroupSAPBEventInterface) => void
}

/**
 * Imperative event resolver interface for programmatically emitting SAPB events.
 */
export interface SAPBResolver {
  startDocument(): void
  endDocument(): void
  startMessage(): void
  endMessage(): void
  fieldVarint(fieldNumber: number, value: bigint | number): void
  fieldFixed64(fieldNumber: number, value: Uint8Array): void
  fieldLengthDelimited(fieldNumber: number, value: Uint8Array | string): void
  fieldFixed32(fieldNumber: number, value: Uint8Array): void
  startGroup(fieldNumber: number): void
  endGroup(fieldNumber: number): void
  close(): void
}
