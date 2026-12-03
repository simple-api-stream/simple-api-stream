import { ErrorEvent as BaseErrorEvent } from "@simple-api-stream/core";
import type { ErrorSAMPEventInterface } from "../event-interface/index.js";

/**
 * Concrete SAMP event representing an inline parse error.
 */
export class ErrorEvent extends BaseErrorEvent implements ErrorSAMPEventInterface {
  /**
   * @param error Underlying parse error value.
   */
  constructor(error: unknown) {
    super(error);
  }
}
