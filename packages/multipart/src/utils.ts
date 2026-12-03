const BOUNDARY_REGEX = /;\s*boundary\s*=\s*(?:"([^"]*)"|([^\s;]+))/i;

/**
 * Extracts the `boundary` parameter from a `Content-Type` header value, if present.
 * @param contentType Raw `Content-Type` header value, or `null`.
 */
export function extractBoundary(contentType: string | null): string | undefined {
  if (!contentType) return undefined;
  const match = BOUNDARY_REGEX.exec(contentType);
  const value = (match?.[1] ?? match?.[2])?.trim();
  return value && value.length > 0 ? value : undefined;
}

/**
 * Parsed representation of a `Content-Disposition` header value.
 */
export type ContentDisposition = {
  type: string
  name?: string
  filename?: string
};

function decodeRFC5987(raw: string): string {
  // Format: charset'language'percent-encoded-value
  const firstQuote = raw.indexOf("'");
  if (firstQuote === -1) return raw;
  const secondQuote = raw.indexOf("'", firstQuote + 1);
  if (secondQuote === -1) return raw;
  const charset = raw.slice(0, firstQuote).trim().toLowerCase() || "utf-8";
  const encoded = raw.slice(secondQuote + 1);
  const bytes: number[] = [];
  for (let i = 0; i < encoded.length; i++) {
    if (encoded[i] === "%" && i + 2 < encoded.length) {
      const hex = encoded.slice(i + 1, i + 3);
      const code = Number.parseInt(hex, 16);
      if (!Number.isNaN(code)) {
        bytes.push(code);
        i += 2;
        continue;
      }
    }
    bytes.push(encoded.charCodeAt(i) & 0xff);
  }
  try {
    return new TextDecoder(charset).decode(new Uint8Array(bytes));
  }
  catch {
    return new TextDecoder("utf-8").decode(new Uint8Array(bytes));
  }
}

/**
 * Parses a `Content-Disposition` header value (supporting quoted values, escaped quotes,
 * and RFC 5987 `filename*` extended parameters, which take precedence over `filename`).
 * @param value Raw `Content-Disposition` header value, or `null`.
 */
export function parseContentDisposition(value: string | null): ContentDisposition | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;

  const semi = trimmed.indexOf(";");
  const type = (semi === -1 ? trimmed : trimmed.slice(0, semi)).trim().toLowerCase();
  const result: ContentDisposition = { type };
  if (semi === -1) return result;

  let rest = trimmed.slice(semi + 1);
  let filenameStar: string | undefined;

  while (rest.length > 0) {
    rest = rest.trimStart();
    if (rest.startsWith(";")) {
      rest = rest.slice(1);
      continue;
    }
    const eq = rest.indexOf("=");
    if (eq === -1) break;
    const paramName = rest.slice(0, eq).trim().toLowerCase();
    rest = rest.slice(eq + 1).trimStart();

    let paramValue: string;
    if (rest.startsWith("\"")) {
      let i = 1;
      let buf = "";
      while (i < rest.length) {
        const ch = rest[i];
        if (ch === "\\" && i + 1 < rest.length) {
          buf += rest[i + 1];
          i += 2;
          continue;
        }
        if (ch === "\"") {
          i++;
          break;
        }
        buf += ch;
        i++;
      }
      paramValue = buf;
      rest = rest.slice(i);
      const nextSemi = rest.indexOf(";");
      rest = nextSemi === -1 ? "" : rest.slice(nextSemi + 1);
    }
    else {
      const nextSemi = rest.indexOf(";");
      if (nextSemi === -1) {
        paramValue = rest.trim();
        rest = "";
      }
      else {
        paramValue = rest.slice(0, nextSemi).trim();
        rest = rest.slice(nextSemi + 1);
      }
    }

    if (paramName === "name") {
      result.name = paramValue;
    }
    else if (paramName === "filename*") {
      filenameStar = decodeRFC5987(paramValue);
    }
    else if (paramName === "filename") {
      result.filename = paramValue;
    }
  }

  if (filenameStar !== undefined) {
    result.filename = filenameStar;
  }

  return result;
}
