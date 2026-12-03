import type { PartHeaderMultipartEventInterface } from "../event-interface/index.js";
import { MultipartEvent } from "./MultipartEvent.js";

/**
 * Event class representing a single header entry inside a multipart part.
 */
export class PartHeaderEvent
  extends MultipartEvent<"partHeader">
  implements PartHeaderMultipartEventInterface {
  key: string;
  value: string;

  /**
   * Creates a new `PartHeaderEvent`.
   * @param key Header field name.
   * @param value Header field value.
   */
  constructor(key: string, value: string) {
    super("partHeader");
    this.key = key;
    this.value = value;
  }
}
