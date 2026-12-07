import type {
  MultipartEventInterface,
  MultipartResponseEventInterface,
} from "../event-interface/index.js";

type MultipartEventName = MultipartEventInterface["name"] | MultipartResponseEventInterface["name"];

/**
 * Base class for multipart event objects with default no-op `AsyncDisposable` support.
 */
export class MultipartEvent<T extends MultipartEventName> implements AsyncDisposable {
  name: T;
  /**
   * Creates a new `MultipartEvent`.
   * @param name Event name discriminant.
   */
  constructor(name: T) {
    this.name = name;
  }

  async [Symbol.asyncDispose](): Promise<void> {}
}
