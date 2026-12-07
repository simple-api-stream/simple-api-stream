import type { TarEntryType, TarHeader } from "./event-interface/index.js";

/**
 * Standard TAR block size in bytes (512).
 */
export const TAR_BLOCK_SIZE = 512;

/**
 * Error thrown by TAR header/archive parsers when corrupted, truncated, or disallowed archive data is encountered.
 */
export class BinaryToEventParserError extends Error {
  /**
   * Creates a new `BinaryToEventParserError`.
   *
   * @param message Human-readable description of the parse error.
   * @param options Standard `ErrorOptions` (such as `cause`).
   */
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "BinaryToEventParserError";
  }
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder("utf-8");

const TYPEFLAG_TO_TYPE: Record<string, TarEntryType> = {
  "0": "file",
  "\0": "file",
  "1": "link",
  "2": "symlink",
  "3": "character-device",
  "4": "block-device",
  "5": "directory",
  "6": "fifo",
  "7": "contiguous-file",
};

const TYPE_TO_TYPEFLAG: Record<string, number> = {
  "file": 0x30,
  "link": 0x31,
  "symlink": 0x32,
  "character-device": 0x33,
  "block-device": 0x34,
  "directory": 0x35,
  "fifo": 0x36,
  "contiguous-file": 0x37,
};

/**
 * Returns `true` if every byte in the 512-byte TAR block is `0x00`.
 *
 * @param block 512-byte TAR block.
 */
export function isZeroBlock(block: Uint8Array): boolean {
  for (let i = 0; i < block.byteLength; i++) {
    if (block[i] !== 0) return false;
  }
  return true;
}

function decodeCString(buf: Uint8Array, start: number, length: number): string {
  let end = start;
  const max = start + length;
  while (end < max && buf[end] !== 0) {
    end++;
  }
  return textDecoder.decode(buf.subarray(start, end));
}

function parseTarNumber(buf: Uint8Array, start: number, length: number, fieldName: string): number {
  const first = buf[start];
  // GNU base-256 binary encoding (high bit set)
  if ((first & 0x80) !== 0) {
    const negative = (first & 0x40) !== 0;
    let value = negative ? -1n : 0n;
    value = (value << 7n) | BigInt(first & 0x7f);
    for (let i = 1; i < length; i++) {
      value = (value << 8n) | BigInt(buf[start + i]);
    }
    const num = Number(value);
    if (!Number.isSafeInteger(num)) {
      throw new BinaryToEventParserError(`TAR ${fieldName} exceeds safe integer range`);
    }
    return num;
  }

  let s = decodeCString(buf, start, length).trim();
  if (s.length === 0) return 0;
  // Strip trailing non-octal NUL/space padding if any
  const spaceIdx = s.indexOf(" ");
  if (spaceIdx !== -1) {
    s = s.slice(0, spaceIdx);
  }
  if (!/^[0-7]+$/.test(s)) {
    throw new BinaryToEventParserError(`Invalid octal value in TAR ${fieldName}: "${s}"`);
  }
  return Number.parseInt(s, 8);
}

function computeChecksums(block: Uint8Array): { unsigned: number, signed: number } {
  let unsigned = 0;
  let signed = 0;
  for (let i = 0; i < TAR_BLOCK_SIZE; i++) {
    const b = (i >= 148 && i < 156) ? 0x20 : block[i];
    unsigned += b;
    signed += b < 128 ? b : b - 256;
  }
  return { unsigned, signed };
}

/**
 * Decoded raw 512-byte TAR header block including the raw `typeflag` character.
 */
export type DecodedTarBlock = {
  typeflag: string
  header: TarHeader
};

/**
 * Decodes and checksum-validates a single 512-byte POSIX USTAR / GNU TAR header block.
 *
 * @param block 512-byte header block.
 */
export function decodeTarHeader(block: Uint8Array): DecodedTarBlock {
  const expected = parseTarNumber(block, 148, 8, "checksum");
  const { unsigned, signed } = computeChecksums(block);
  if (expected !== unsigned && expected !== signed) {
    throw new BinaryToEventParserError(
      `TAR header checksum mismatch: expected ${expected}, computed ${unsigned}`,
    );
  }

  const rawName = decodeCString(block, 0, 100);
  const mode = parseTarNumber(block, 100, 8, "mode");
  const uid = parseTarNumber(block, 108, 8, "uid");
  const gid = parseTarNumber(block, 116, 8, "gid");
  const size = parseTarNumber(block, 124, 12, "size");
  const mtimeSeconds = parseTarNumber(block, 136, 12, "mtime");
  const typeflagByte = block[156];
  const typeflag = String.fromCharCode(typeflagByte);
  const linkname = decodeCString(block, 157, 100);
  const magic = decodeCString(block, 257, 6);
  const uname = decodeCString(block, 265, 32);
  const gname = decodeCString(block, 297, 32);
  const devmajor = parseTarNumber(block, 329, 8, "devmajor");
  const devminor = parseTarNumber(block, 337, 8, "devminor");
  const prefix = magic.startsWith("ustar") ? decodeCString(block, 345, 155) : "";

  const name = prefix.length > 0 ? `${prefix}/${rawName}` : rawName;
  const type: TarEntryType = TYPEFLAG_TO_TYPE[typeflag] ?? typeflag;

  return {
    typeflag,
    header: {
      name,
      mode,
      uid,
      gid,
      size,
      mtime: new Date(mtimeSeconds * 1000),
      type,
      linkname,
      uname,
      gname,
      devmajor,
      devminor,
    },
  };
}

/**
 * Parses POSIX PAX extended header records (`<length> <key>=<value>\n`) from raw UTF-8 bytes.
 *
 * @param bytes PAX extended header payload bytes.
 */
export function parsePaxRecords(bytes: Uint8Array): Record<string, string> {
  const records: Record<string, string> = {};
  let offset = 0;

  while (offset < bytes.byteLength) {
    let spaceIdx = offset;
    while (spaceIdx < bytes.byteLength && bytes[spaceIdx] !== 0x20) {
      spaceIdx++;
    }
    if (spaceIdx === offset || spaceIdx >= bytes.byteLength) {
      throw new BinaryToEventParserError("Malformed PAX extended header record (missing length delimiter)");
    }
    const lenStr = textDecoder.decode(bytes.subarray(offset, spaceIdx));
    const recordLen = Number.parseInt(lenStr, 10);
    if (!Number.isInteger(recordLen) || recordLen <= 0 || offset + recordLen > bytes.byteLength) {
      throw new BinaryToEventParserError(`Invalid PAX extended header record length: "${lenStr}"`);
    }
    const recordEnd = offset + recordLen;
    if (bytes[recordEnd - 1] !== 0x0a) {
      throw new BinaryToEventParserError("Malformed PAX extended header record (missing trailing newline)");
    }
    const body = textDecoder.decode(bytes.subarray(spaceIdx + 1, recordEnd - 1));
    const eqIdx = body.indexOf("=");
    if (eqIdx === -1) {
      throw new BinaryToEventParserError("Malformed PAX extended header record (missing '=')");
    }
    const key = body.slice(0, eqIdx);
    const val = body.slice(eqIdx + 1);
    Object.defineProperty(records, key, {
      value: val,
      writable: true,
      enumerable: true,
      configurable: true,
    });
    offset = recordEnd;
  }

  return records;
}

/**
 * Applies merged PAX extended header attributes onto a decoded `TarHeader`.
 *
 * @param header Base decoded USTAR header.
 * @param pax Merged PAX key-value attributes.
 */
export function applyPaxHeaders(header: TarHeader, pax: Record<string, string>): TarHeader {
  const updated: TarHeader = { ...header, pax: { ...pax } };
  if (Object.prototype.hasOwnProperty.call(pax, "path")) {
    updated.name = pax.path;
  }
  if (Object.prototype.hasOwnProperty.call(pax, "linkpath")) {
    updated.linkname = pax.linkpath;
  }
  if (Object.prototype.hasOwnProperty.call(pax, "size")) {
    const parsedSize = Number(pax.size);
    if (!Number.isSafeInteger(parsedSize) || parsedSize < 0) {
      throw new BinaryToEventParserError(`Invalid PAX size attribute: "${pax.size}"`);
    }
    updated.size = parsedSize;
  }
  if (Object.prototype.hasOwnProperty.call(pax, "mtime")) {
    const parsedMtime = Number(pax.mtime);
    if (!Number.isFinite(parsedMtime)) {
      throw new BinaryToEventParserError(`Invalid PAX mtime attribute: "${pax.mtime}"`);
    }
    updated.mtime = new Date(Math.round(parsedMtime * 1000));
  }
  if (Object.prototype.hasOwnProperty.call(pax, "uid")) {
    updated.uid = Number(pax.uid);
  }
  if (Object.prototype.hasOwnProperty.call(pax, "gid")) {
    updated.gid = Number(pax.gid);
  }
  if (Object.prototype.hasOwnProperty.call(pax, "uname")) {
    updated.uname = pax.uname;
  }
  if (Object.prototype.hasOwnProperty.call(pax, "gname")) {
    updated.gname = pax.gname;
  }
  return updated;
}

function isPureAscii(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) > 0x7f) return false;
  }
  return true;
}

function writeAscii(target: Uint8Array, offset: number, maxLen: number, text: string): void {
  const encoded = textEncoder.encode(text);
  const len = Math.min(encoded.byteLength, maxLen);
  target.set(encoded.subarray(0, len), offset);
}

function writeOctal(target: Uint8Array, offset: number, width: number, value: number): void {
  const safeVal = Math.max(0, Math.floor(value));
  const digits = width - 1;
  const str = safeVal.toString(8).padStart(digits, "0").slice(-digits);
  writeAscii(target, offset, digits, str);
  target[offset + digits] = 0;
}

function splitUstarPath(name: string): { prefix: string, shortName: string } | null {
  if (!isPureAscii(name)) return null;
  if (name.length <= 100) {
    return { prefix: "", shortName: name };
  }
  if (name.length > 256) return null;
  // Find a '/' split where prefix <= 155 and shortName <= 100
  const minSlash = Math.max(1, name.length - 101);
  const maxSlash = Math.min(155, name.length - 2);
  for (let i = maxSlash; i >= minSlash; i--) {
    if (name[i] === "/") {
      return { prefix: name.slice(0, i), shortName: name.slice(i + 1) };
    }
  }
  return null;
}

function encodePaxPayload(records: Record<string, string>): Uint8Array<ArrayBuffer> {
  const parts: Uint8Array[] = [];
  let total = 0;
  for (const [key, val] of Object.entries(records)) {
    const tail = textEncoder.encode(` ${key}=${val}\n`);
    let len = tail.byteLength + 1;
    while (String(len).length + tail.byteLength !== len) {
      len = String(len).length + tail.byteLength;
    }
    const line = new Uint8Array(len);
    const lenBytes = textEncoder.encode(String(len));
    line.set(lenBytes, 0);
    line.set(tail, lenBytes.byteLength);
    parts.push(line);
    total += len;
  }
  const out = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.byteLength;
  }
  return out;
}

function buildUstarBlock(
  shortName: string,
  prefix: string,
  typeflag: number,
  header: TarHeader,
): Uint8Array<ArrayBuffer> {
  const block = new Uint8Array(new ArrayBuffer(TAR_BLOCK_SIZE));
  writeAscii(block, 0, 100, shortName);
  writeOctal(block, 100, 8, header.mode);
  writeOctal(block, 108, 8, header.uid);
  writeOctal(block, 116, 8, header.gid);
  writeOctal(block, 124, 12, Math.min(header.size, 0o77777777777));
  writeOctal(block, 136, 12, Math.floor(header.mtime.getTime() / 1000));
  // Fill checksum field with ASCII spaces before computing checksum
  block.fill(0x20, 148, 156);
  block[156] = typeflag;
  writeAscii(block, 157, 100, header.linkname);
  writeAscii(block, 257, 6, "ustar\0");
  writeAscii(block, 263, 2, "00");
  writeAscii(block, 265, 32, header.uname);
  writeAscii(block, 297, 32, header.gname);
  writeOctal(block, 329, 8, header.devmajor);
  writeOctal(block, 337, 8, header.devminor);
  writeAscii(block, 345, 155, prefix);

  const { unsigned } = computeChecksums(block);
  writeOctal(block, 148, 7, unsigned);
  block[155] = 0x20;
  return block;
}

/**
 * Encodes a `TarHeader` into one 512-byte USTAR header block, automatically prepending
 * a POSIX PAX extended header (`typeflag = 'x'`) whenever path, linkname, size, mtime,
 * non-ASCII metadata, or custom `header.pax` attributes require it.
 *
 * @param header Entry header metadata to serialize.
 */
export function encodeTarHeaderBlocks(header: TarHeader): Uint8Array<ArrayBuffer> {
  const pax: Record<string, string> = header.pax ? { ...header.pax } : {};
  const split = splitUstarPath(header.name);
  let shortName: string;
  let prefix: string;

  if (split) {
    shortName = split.shortName;
    prefix = split.prefix;
  }
  else {
    pax.path = header.name;
    shortName = header.name.slice(0, 100);
    prefix = "";
  }

  if (header.linkname.length > 100 || !isPureAscii(header.linkname)) {
    pax.linkpath = header.linkname;
  }
  if (header.size > 0o77777777777) {
    pax.size = String(header.size);
  }
  if (header.mtime.getTime() % 1000 !== 0) {
    pax.mtime = (header.mtime.getTime() / 1000).toFixed(3);
  }
  if (header.uname.length > 32 || !isPureAscii(header.uname)) {
    pax.uname = header.uname;
  }
  if (header.gname.length > 32 || !isPureAscii(header.gname)) {
    pax.gname = header.gname;
  }

  const typeflag = TYPE_TO_TYPEFLAG[header.type] ?? header.type.charCodeAt(0);
  const mainBlock = buildUstarBlock(shortName, prefix, typeflag, header);

  if (Object.keys(pax).length === 0) {
    return mainBlock;
  }

  const paxPayload = encodePaxPayload(pax);
  const paxPaddedLen = Math.ceil(paxPayload.byteLength / TAR_BLOCK_SIZE) * TAR_BLOCK_SIZE;
  const paxHeaderBlock = buildUstarBlock(
    `PaxHeaders/${shortName.slice(0, 88)}`,
    "",
    0x78, // 'x'
    {
      name: `PaxHeaders/${shortName.slice(0, 88)}`,
      mode: 0o644,
      uid: 0,
      gid: 0,
      size: paxPayload.byteLength,
      mtime: header.mtime,
      type: "x",
      linkname: "",
      uname: "",
      gname: "",
      devmajor: 0,
      devminor: 0,
    },
  );

  const combined = new Uint8Array(new ArrayBuffer(TAR_BLOCK_SIZE + paxPaddedLen + TAR_BLOCK_SIZE));
  combined.set(paxHeaderBlock, 0);
  combined.set(paxPayload, TAR_BLOCK_SIZE);
  combined.set(mainBlock, TAR_BLOCK_SIZE + paxPaddedLen);
  return combined;
}
