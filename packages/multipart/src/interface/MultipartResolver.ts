import type { MultipartBodyInput } from "./MultipartBodyInput.js";

/**
 * Imperative event resolver interface for programmatically emitting multipart events.
 */
export interface MultipartResolver {
  startDocument(): void
  endDocument(): void
  startPart(): void
  /**
   * Emits a `PartHeaderEvent`.
   * @param key Header field name.
   * @param value Header field value.
   */
  partHeader(key: string, value: string): void
  /**
   * Emits a `PartBodyEvent`.
   * @param body Part body content as a string, `Uint8Array`, `Blob`, or `ReadableStream`.
   */
  partBody(body: MultipartBodyInput): void
  endPart(): void
  /**
   * Emits a full part (`StartPart`, headers, body, `EndPart`) from a Fetch `Response`.
   * @param response Fetch `Response` whose headers and body form the part.
   */
  partResponse(response: Response): void
  close(): void
}
