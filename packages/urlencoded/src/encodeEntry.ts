import type { SAUEventInterface } from "./event-interface/index.js";

const textEncoder = new TextEncoder();
const HEX_UPPER = textEncoder.encode("0123456789ABCDEF");

function isUnencodedByte(b: number): boolean {
  return (
    b === 0x2a
    || b === 0x2d
    || b === 0x2e
    || (b >= 0x30 && b <= 0x39)
    || (b >= 0x41 && b <= 0x5a)
    || b === 0x5f
    || (b >= 0x61 && b <= 0x7a)
  );
}

/**
 * Encodes a single `application/x-www-form-urlencoded` key or value component to ASCII bytes.
 *
 * @param text Component string to encode.
 * @param spaceAsPlus Encode ASCII space as `+` when `true`, or `%20` when `false`.
 */
export function encodeUrlEncodedComponent(text: string, spaceAsPlus: boolean): Uint8Array {
  const utf8 = textEncoder.encode(text);
  let outLen = 0;
  for (let i = 0; i < utf8.byteLength; i++) {
    const b = utf8[i];
    outLen += (isUnencodedByte(b) || (spaceAsPlus && b === 0x20)) ? 1 : 3;
  }
  const out = new Uint8Array(outLen);
  let pos = 0;
  for (let i = 0; i < utf8.byteLength; i++) {
    const b = utf8[i];
    if (isUnencodedByte(b)) {
      out[pos++] = b;
    }
    else if (spaceAsPlus && b === 0x20) {
      out[pos++] = 0x2b;
    }
    else {
      out[pos++] = 0x25;
      out[pos++] = HEX_UPPER[b >> 4];
      out[pos++] = HEX_UPPER[b & 0x0f];
    }
  }
  return out;
}

/**
 * Encodes a single `entry` event (with optional leading `&` separator) into ASCII bytes.
 *
 * @param event SAU entry event.
 * @param entryIndex Zero-based index of the entry in the current document.
 * @param spaceAsPlus Encode ASCII space as `+` when `true`, or `%20` when `false`.
 * @param omitEmptyEquals Omit `=` when `event.value === ""`.
 */
export function encodeUrlEncodedEntryBytes(
  event: Extract<SAUEventInterface, { name: "entry" }>,
  entryIndex: number,
  spaceAsPlus: boolean,
  omitEmptyEquals: boolean,
): Uint8Array {
  const keyBytes = encodeUrlEncodedComponent(event.key, spaceAsPlus);
  const includeEquals = !(event.value === "" && (omitEmptyEquals || event.hasValue === false));
  const valueBytes = includeEquals ? encodeUrlEncodedComponent(event.value, spaceAsPlus) : null;
  const prefixLen = entryIndex > 0 ? 1 : 0;
  const totalLen = prefixLen + keyBytes.byteLength + (valueBytes ? 1 + valueBytes.byteLength : 0);
  const out = new Uint8Array(totalLen);
  let offset = 0;
  if (prefixLen === 1) {
    out[offset++] = 0x26;
  }
  out.set(keyBytes, offset);
  offset += keyBytes.byteLength;
  if (valueBytes) {
    out[offset++] = 0x3d;
    out.set(valueBytes, offset);
  }
  return out;
}
