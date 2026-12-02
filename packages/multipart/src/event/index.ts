import {
  EndDocumentEvent as BaseEndDocumentEvent,
  SAEvent,
  StartDocumentEvent as BaseStartDocumentEvent,
} from "@simple-api-stream/core";
import type {
  EndDocumentMultipartEventInterface,
  EndPartMultipartEventInterface,
  MultipartEventInterface,
  MultipartResponseEventInterface,
  PartBodyMultipartEventInterface,
  PartHeaderMultipartEventInterface,
  PartResponseMultipartEventInterface,
  StartDocumentMultipartEventInterface,
  StartPartMultipartEventInterface,
} from "../event-interface/index.js";

/**
 * Document kind discriminator for multipart (`"multipart"`) start-document events.
 */
export const MULTIPART_DOCUMENT_KIND = "multipart";

type MultipartEventName = MultipartEventInterface["name"] | MultipartResponseEventInterface["name"];

/**
 * Base class for multipart event objects with default no-op `AsyncDisposable` support.
 */
export class MultipartEvent<T extends MultipartEventName> extends SAEvent<T> implements AsyncDisposable {
  async [Symbol.asyncDispose](): Promise<void> {}
}

/**
 * Event class representing the start of a multipart stream (`kind: "multipart"`).
 */
export class StartDocumentEvent
  extends BaseStartDocumentEvent<typeof MULTIPART_DOCUMENT_KIND>
  implements StartDocumentMultipartEventInterface {
  constructor() {
    super(MULTIPART_DOCUMENT_KIND);
  }

  async [Symbol.asyncDispose](): Promise<void> {}
}

/**
 * Event class representing the end of a multipart stream.
 */
export class EndDocumentEvent
  extends BaseEndDocumentEvent
  implements EndDocumentMultipartEventInterface {
  async [Symbol.asyncDispose](): Promise<void> {}
}

/**
 * Event class representing the start of a multipart part.
 */
export class StartPartEvent
  extends MultipartEvent<"startPart">
  implements StartPartMultipartEventInterface {
  constructor() {
    super("startPart");
  }
}

/**
 * Event class representing a single header entry inside a multipart part.
 */
export class PartHeaderEvent
  extends MultipartEvent<"partHeader">
  implements PartHeaderMultipartEventInterface {
  key: string;
  value: string;

  constructor(key: string, value: string) {
    super("partHeader");
    this.key = key;
    this.value = value;
  }
}

/**
 * Event class representing the streaming body of a multipart part.
 */
export class PartBodyEvent
  extends MultipartEvent<"partBody">
  implements PartBodyMultipartEventInterface {
  body: ReadableStream<Uint8Array<ArrayBuffer>>;
  #dispose: () => Promise<void>;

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

/**
 * Event class representing the end of a multipart part.
 */
export class EndPartEvent
  extends MultipartEvent<"endPart">
  implements EndPartMultipartEventInterface {
  constructor() {
    super("endPart");
  }
}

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
