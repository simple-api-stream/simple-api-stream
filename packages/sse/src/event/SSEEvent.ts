import type { SSEEventInterface } from "../event-interface/index.js";

/**
 * Base class for SSE (Server-Sent Events) event objects.
 */
export class SSEEvent<T extends SSEEventInterface["name"]> {
  name: T;
  /**
   * Creates a new `SSEEvent`.
   * @param name Event name discriminant.
   */
  constructor(name: T) {
    this.name = name;
  }
}
