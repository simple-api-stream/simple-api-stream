import { SAEvent } from "@simple-api-stream/core";
import type {
  MultipartEventInterface,
  MultipartResponseEventInterface,
} from "../event-interface/index.js";

type MultipartEventName = MultipartEventInterface["name"] | MultipartResponseEventInterface["name"];

/**
 * Base class for multipart event objects with default no-op `AsyncDisposable` support.
 */
export class MultipartEvent<T extends MultipartEventName> extends SAEvent<T> implements AsyncDisposable {
  async [Symbol.asyncDispose](): Promise<void> {}
}
