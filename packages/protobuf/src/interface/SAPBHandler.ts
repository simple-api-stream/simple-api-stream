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
