import type { TarEventInterface } from "../event-interface/index.js";

/**
 * Base class for TAR event objects with default no-op `AsyncDisposable` support.
 */
export class TarEvent<T extends TarEventInterface["name"]> implements AsyncDisposable {
  name: T;

  /**
   * Creates a new `TarEvent`.
   *
   * @param name Event name discriminant.
   */
  constructor(name: T) {
    this.name = name;
  }

  async [Symbol.asyncDispose](): Promise<void> {}
}
