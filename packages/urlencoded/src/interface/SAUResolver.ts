/**
 * Imperative builder interface for emitting SAU (Simple API for URL-encoded) events via `ResolveToEventReadableStream`.
 */
export interface SAUResolver {
  startDocument(): void
  endDocument(): void
  entry(key: string, value?: string, hasValue?: boolean): void
  close(): void
}
