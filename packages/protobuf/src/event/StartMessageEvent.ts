import type { StartMessageSAPBEventInterface } from "../event-interface/index.js";
import { SAPBEvent } from "./SAPBEvent.js";

/**
 * Concrete SAPB event marking the start of a Protobuf message.
 */
export class StartMessageEvent extends SAPBEvent<"startMessage"> implements StartMessageSAPBEventInterface {
  constructor() {
    super("startMessage");
  }
}
