import type { EndDocumentSAPBEventInterface } from "./EndDocumentSAPBEventInterface.js";
import type { EndGroupSAPBEventInterface } from "./EndGroupSAPBEventInterface.js";
import type { EndMessageSAPBEventInterface } from "./EndMessageSAPBEventInterface.js";
import type { FieldFixed32SAPBEventInterface } from "./FieldFixed32SAPBEventInterface.js";
import type { FieldFixed64SAPBEventInterface } from "./FieldFixed64SAPBEventInterface.js";
import type { FieldLengthDelimitedSAPBEventInterface } from "./FieldLengthDelimitedSAPBEventInterface.js";
import type { FieldVarintSAPBEventInterface } from "./FieldVarintSAPBEventInterface.js";
import type { StartDocumentSAPBEventInterface } from "./StartDocumentSAPBEventInterface.js";
import type { StartGroupSAPBEventInterface } from "./StartGroupSAPBEventInterface.js";
import type { StartMessageSAPBEventInterface } from "./StartMessageSAPBEventInterface.js";

/**
 * Discriminated union of all SAPB (Simple API for Protobuf Wire Format) stream events.
 */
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
