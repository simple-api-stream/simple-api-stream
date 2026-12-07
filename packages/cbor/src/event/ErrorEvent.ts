import type { ErrorSACBEventInterface } from "../event-interface/index.js";
import { SACBEvent } from "./SACBEvent.js";

/**
 * Concrete SACB event representing an inline parse error.
 */
export class ErrorEvent extends SACBEvent<"error"> implements ErrorSACBEventInterface {
  error: unknown;
  /**
   * @param error Underlying parse error value.
   */
  constructor(error: unknown) {
    super("error");
    this.error = error;
  }
}
