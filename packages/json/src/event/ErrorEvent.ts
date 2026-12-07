import type { ErrorSAJEventInterface } from "../event-interface/index.js";
import { SAJEvent } from "./SAJEvent.js";

/**
 * Event class representing an inline JSON parse error.
 */
export class ErrorEvent extends SAJEvent<"error"> implements ErrorSAJEventInterface {
  error: unknown;
  /**
   * Creates a new `ErrorEvent`.
   * @param error The error value associated with the event.
   */
  constructor(error: unknown) {
    super("error");
    this.error = error;
  }
}
