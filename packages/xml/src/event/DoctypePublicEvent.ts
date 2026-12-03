import type { DoctypeSAXEventPublicInterface } from "../event-interface/index.js";
import { DoctypeBaseEvent } from "./DoctypeBaseEvent.js";

/**
 * Event class representing an XML `<!DOCTYPE root PUBLIC "...">` declaration.
 */
export class DoctypePublicEvent extends DoctypeBaseEvent implements DoctypeSAXEventPublicInterface {
  dtdType: "PUBLIC";
  uri?: string;
  identifier: string;
  /**
   * Creates a new `DoctypePublicEvent`.
   * @param root The root element name declared in the DOCTYPE.
   * @param options PUBLIC DTD options including `dtdType`, `identifier`, optional `uri`, and optional internal declarations.
   */
  constructor(root: string, options: {
    dtdType: "PUBLIC"
    uri?: string
    identifier: string
  } & ConstructorParameters<typeof DoctypeBaseEvent>[1]) {
    super(root, options);
    this.dtdType = options.dtdType;
    this.uri = options.uri;
    this.identifier = options.identifier;
  }
}
