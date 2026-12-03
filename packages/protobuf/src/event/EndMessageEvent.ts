import type { EndMessageSAPBEventInterface } from "../event-interface/index.js";
import { SAPBEvent } from "./SAPBEvent.js";

/**
 * Concrete SAPB event marking the end of a Protobuf message.
 */
export class EndMessageEvent extends SAPBEvent<"endMessage"> implements EndMessageSAPBEventInterface {
  constructor() {
    super("endMessage");
  }
}
