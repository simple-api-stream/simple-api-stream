import type { TarEntryInput } from "../event-interface/index.js";

/**
 * Imperative builder interface for emitting TAR stream events via `ResolveToEventReadableStream`.
 */
export interface TarResolver {
  startDocument(): void
  endDocument(): void
  entry(input: TarEntryInput): void
  file(
    name: string,
    body: Uint8Array | string | ReadableStream<Uint8Array>,
    options?: Omit<TarEntryInput, "name" | "type" | "body">,
  ): void
  directory(name: string, options?: Omit<TarEntryInput, "name" | "type" | "body" | "size">): void
  symlink(
    name: string,
    linkname: string,
    options?: Omit<TarEntryInput, "name" | "type" | "linkname" | "body" | "size">,
  ): void
  close(): void
}
