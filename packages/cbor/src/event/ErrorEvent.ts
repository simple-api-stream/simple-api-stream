import { ErrorEvent as BaseErrorEvent } from "@simple-api-stream/core";
import type { ErrorSACBEventInterface } from "../event-interface/index.js";

/**
 * Concrete SACB event representing an inline parse error.
 */
export class ErrorEvent extends BaseErrorEvent implements ErrorSACBEventInterface {
  /**
   * @param error Underlying parse error value.
   */
  constructor(error: unknown) {
    super(error);
  }
}
