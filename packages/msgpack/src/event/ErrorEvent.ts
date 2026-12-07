import type { ErrorSAMPEventInterface } from "../event-interface/index.js";
import { SAMPEvent } from "./SAMPEvent.js";

/**
 * Concrete SAMP event representing an inline parse error.
 */
export class ErrorEvent extends SAMPEvent<"error"> implements ErrorSAMPEventInterface {
  error: unknown;
  /**
   * @param error Underlying parse error value.
   */
  constructor(error: unknown) {
    super("error");
    this.error = error;
  }
}
