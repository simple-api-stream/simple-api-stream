import type { PartResponseMultipartEventInterface } from "../event-interface/index.js";
import { MultipartEvent } from "./MultipartEvent.js";

/**
 * Event class representing a multipart part materialized as a Fetch `Response`.
 */
export class PartResponseEvent
  extends MultipartEvent<"partResponse">
  implements PartResponseMultipartEventInterface {
  response: Response;
  headers: Headers;
  fieldName?: string;
  filename?: string;
  contentType?: string;
  #dispose: () => Promise<void>;

  /**
   * Creates a new `PartResponseEvent`.
   * @param options Part response, headers, optional metadata (`fieldName`, `filename`, `contentType`), and optional async disposer.
   */
  constructor(
    options: {
      response: Response
      headers: Headers
      fieldName?: string
      filename?: string
      contentType?: string
      dispose?: () => Promise<void>
    },
  ) {
    super("partResponse");
    this.response = options.response;
    this.headers = options.headers;
    if (options.fieldName !== undefined) {
      this.fieldName = options.fieldName;
    }
    if (options.filename !== undefined) {
      this.filename = options.filename;
    }
    if (options.contentType !== undefined) {
      this.contentType = options.contentType;
    }
    this.#dispose = options.dispose ?? (async () => {
      if (this.response.body && !this.response.body.locked) {
        await this.response.body.cancel();
      }
    });
  }

  override async [Symbol.asyncDispose](): Promise<void> {
    await this.#dispose();
  }
}
