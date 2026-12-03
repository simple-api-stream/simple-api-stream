import type { StartGroupSAPBEventInterface } from "../event-interface/index.js";
import { SAPBEvent } from "./SAPBEvent.js";

/**
 * Concrete SAPB event marking a Protobuf wire-type 3 (deprecated proto2 start-group / SGROUP) tag.
 */
export class StartGroupEvent extends SAPBEvent<"startGroup"> implements StartGroupSAPBEventInterface {
  fieldNumber: number;

  /**
   * Creates a new `StartGroupEvent`.
   *
   * @param fieldNumber Protobuf field number of the group.
   */
  constructor(fieldNumber: number) {
    super("startGroup");
    this.fieldNumber = fieldNumber;
  }
}
