import type { EndGroupSAPBEventInterface } from "../event-interface/index.js";
import { SAPBEvent } from "./SAPBEvent.js";

/**
 * Concrete SAPB event marking a Protobuf wire-type 4 (deprecated proto2 end-group / EGROUP) tag.
 */
export class EndGroupEvent extends SAPBEvent<"endGroup"> implements EndGroupSAPBEventInterface {
  fieldNumber: number;

  /**
   * Creates a new `EndGroupEvent`.
   *
   * @param fieldNumber Protobuf field number of the group.
   */
  constructor(fieldNumber: number) {
    super("endGroup");
    this.fieldNumber = fieldNumber;
  }
}
