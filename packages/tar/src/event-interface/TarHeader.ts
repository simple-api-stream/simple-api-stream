/**
 * Normalized TAR entry type derived from the USTAR `typeflag` byte.
 */
export type TarEntryType
  = "file"
    | "link"
    | "symlink"
    | "character-device"
    | "block-device"
    | "directory"
    | "fifo"
    | "contiguous-file"
    | (string & {});

/**
 * Decoded POSIX USTAR / PAX / GNU TAR entry header metadata.
 */
export interface TarHeader {
  /** Entry path name (incorporating USTAR `prefix`, PAX `path`, or GNU LongName). */
  name: string
  /** File mode / permissions bits (e.g. `0o644` for files, `0o755` for directories). */
  mode: number
  /** Numeric owner user ID. */
  uid: number
  /** Numeric owner group ID. */
  gid: number
  /** Entry payload size in bytes (`0` for directories, symlinks, etc.). */
  size: number
  /** Last modification time as a `Date`. */
  mtime: Date
  /** Normalized entry type (`"file"`, `"directory"`, `"symlink"`, etc.). */
  type: TarEntryType
  /** Link target path for `"link"` and `"symlink"` entries (incorporating PAX `linkpath` or GNU LongLink). */
  linkname: string
  /** Owner user name (`uname`). */
  uname: string
  /** Owner group name (`gname`). */
  gname: string
  /** Device major number (for device nodes). */
  devmajor: number
  /** Device minor number (for device nodes). */
  devminor: number
  /** Additional PAX extended header key-value attributes, if present. */
  pax?: Record<string, string>
}

/**
 * Input descriptor accepted by `ObjectToEventTransformStream` and `ResolveToEventReadableStream.entry()`.
 */
export interface TarEntryInput {
  /** Entry path name. */
  name: string
  /** Entry type (default: `"file"`, or `"directory"` when `name` ends with `"/"` and `body` is omitted). */
  type?: TarEntryType
  /** File mode / permissions bits (default: `0o755` for directories, `0o644` otherwise). */
  mode?: number
  /** Numeric owner user ID (default: `0`). */
  uid?: number
  /** Numeric owner group ID (default: `0`). */
  gid?: number
  /** Last modification time (default: `new Date(0)`). */
  mtime?: Date
  /** Link target path for `"link"` / `"symlink"` entries (default: `""`). */
  linkname?: string
  /** Owner user name (default: `""`). */
  uname?: string
  /** Owner group name (default: `""`). */
  gname?: string
  /** Device major number (default: `0`). */
  devmajor?: number
  /** Device minor number (default: `0`). */
  devminor?: number
  /** Extra PAX extended header attributes to emit. */
  pax?: Record<string, string>
  /** Explicit byte length (required when `body` is a `ReadableStream`). */
  size?: number
  /** Entry body payload (`string` encoded as UTF-8, `Uint8Array`, `ReadableStream<Uint8Array>`, or omitted/`null` for empty). */
  body?: Uint8Array | string | ReadableStream<Uint8Array> | null
}
