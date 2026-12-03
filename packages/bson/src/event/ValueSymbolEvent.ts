import type { ValueSymbolSABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event carrying a deprecated BSON symbol value (type `0x0E`).
 */
export class ValueSymbolEvent extends SABEvent<"valueSymbol"> implements ValueSymbolSABEventInterface {
  value: string;
  /**
   * Creates a new `ValueSymbolEvent`.
   *
   * @param value Symbol string value.
   */
  constructor(value: string) {
    super("valueSymbol");
    this.value = value;
  }
}
