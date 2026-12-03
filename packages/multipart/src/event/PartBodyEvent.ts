import type { PartBodyMultipartEventInterface } from "../event-interface/index.js";
import { MultipartEvent } from "./MultipartEvent.js";

/**
 * Event class representing the streaming body of a multipart part.
 */
export class PartBodyEvent
  extends MultipartEvent<"partBody">
  implements PartBodyMultipartEventInterface {
  body: ReadableStream<Uint8Array<ArrayBuffer>>;
  #dispose: () => Promise<void>;

  /**
   * Creates a new `PartBodyEvent`.
   * @param body Readable byte stream for the part body.
   * @param dispose Optional async cleanup callback invoked on `[Symbol.asyncDispose]()`.
   */
  constructor(
    body: ReadableStream<Uint8Array<ArrayBuffer>>,
    dispose?: () => Promise<void>,
  ) {
    super("partBody");
    this.body = body;
    this.#dispose = dispose ?? (async () => {
      if (!body.locked) {
        await body.cancel();
      }
    });
  }

  override async [Symbol.asyncDispose](): Promise<void> {
    await this.#dispose();
  }
}
