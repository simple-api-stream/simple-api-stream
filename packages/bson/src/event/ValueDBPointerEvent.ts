import type { ValueDBPointerSABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event carrying a deprecated BSON DBPointer value (type `0x0C`).
 */
export class ValueDBPointerEvent extends SABEvent<"valueDBPointer"> implements ValueDBPointerSABEventInterface {
  namespace: string;
  oid: Uint8Array<ArrayBuffer>;
  /**
   * Creates a new `ValueDBPointerEvent`.
   *
   * @param namespace Target namespace string.
   * @param oid 12-byte ObjectId buffer.
   */
  constructor(namespace: string, oid: Uint8Array) {
    super("valueDBPointer");
    this.namespace = namespace;
    const copy = new Uint8Array(new ArrayBuffer(oid.byteLength));
    copy.set(oid);
    this.oid = copy;
  }
}
