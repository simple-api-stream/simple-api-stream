import type { ErrorSAEventInterface } from "@simple-api-stream/core";

/**
 * SACB event representing a parse error emitted inline when `errorToEvent` is enabled.
 */
export interface ErrorSACBEventInterface extends ErrorSAEventInterface {
  name: "error"
}
