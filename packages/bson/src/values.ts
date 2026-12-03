/**
 * BSON 1.1 element type tags.
 */
export const BSON_TYPE = {
  DOUBLE: 0x01,
  STRING: 0x02,
  DOCUMENT: 0x03,
  ARRAY: 0x04,
  BINARY: 0x05,
  UNDEFINED: 0x06,
  OBJECT_ID: 0x07,
  BOOLEAN: 0x08,
  DATETIME: 0x09,
  NULL: 0x0a,
  REGEXP: 0x0b,
  DB_POINTER: 0x0c,
  JAVASCRIPT: 0x0d,
  SYMBOL: 0x0e,
  JAVASCRIPT_WITH_SCOPE: 0x0f,
  INT32: 0x10,
  TIMESTAMP: 0x11,
  INT64: 0x12,
  DECIMAL128: 0x13,
  MIN_KEY: 0xff,
  MAX_KEY: 0x7f,
} as const;

/**
 * Standard BSON Binary subtype constants.
 */
export const BSON_BINARY_SUBTYPE = {
  GENERIC: 0x00,
  FUNCTION: 0x01,
  BINARY_OLD: 0x02,
  UUID_OLD: 0x03,
  UUID: 0x04,
  MD5: 0x05,
  ENCRYPTED: 0x06,
  COLUMN: 0x07,
  SENSITIVE: 0x08,
  VECTOR: 0x09,
  USER_DEFINED: 0x80,
} as const;

const HEX_RE = /^[0-9a-fA-F]{24}$/;

/**
 * BSON 12-byte ObjectId value (`0x07`).
 */
export class BSONObjectId {
  readonly bytes: Uint8Array<ArrayBuffer>;

  /**
   * Creates a new `BSONObjectId` from 12 raw bytes or a 24-character hex string.
   *
   * @param value 12-byte `Uint8Array` or 24-character hexadecimal string.
   */
  constructor(value: Uint8Array | string) {
    if (typeof value === "string") {
      if (!HEX_RE.test(value)) {
        throw new Error(`Invalid BSON ObjectId hex string: ${value}`);
      }
      const buf = new Uint8Array(new ArrayBuffer(12));
      for (let i = 0; i < 12; i++) {
        buf[i] = Number.parseInt(value.slice(i * 2, i * 2 + 2), 16);
      }
      this.bytes = buf;
    }
    else {
      if (value.byteLength !== 12) {
        throw new Error(`Invalid BSON ObjectId byte length: expected 12, got ${value.byteLength}`);
      }
      const buf = new Uint8Array(new ArrayBuffer(12));
      buf.set(value);
      this.bytes = buf;
    }
  }

  toHexString(): string {
    let hex = "";
    for (const b of this.bytes) {
      hex += b.toString(16).padStart(2, "0");
    }
    return hex;
  }

  toString(): string {
    return this.toHexString();
  }
}

/**
 * BSON Binary value (`0x05`) with raw bytes and subtype byte.
 */
export class BSONBinary {
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly subtype: number;

  /**
   * Creates a new `BSONBinary`.
   *
   * @param bytes Raw binary payload bytes.
   * @param subtype BSON binary subtype byte (default: `BSON_BINARY_SUBTYPE.GENERIC`).
   */
  constructor(bytes: Uint8Array, subtype: number = BSON_BINARY_SUBTYPE.GENERIC) {
    if (!Number.isInteger(subtype) || subtype < 0 || subtype > 0xff) {
      throw new Error(`Invalid BSON Binary subtype: ${subtype}`);
    }
    const copy = new Uint8Array(new ArrayBuffer(bytes.byteLength));
    copy.set(bytes);
    this.bytes = copy;
    this.subtype = subtype;
  }
}

/**
 * BSON internal Timestamp value (`0x11`): unsigned 32-bit increment `i` and timestamp `t`.
 */
export class BSONTimestamp {
  readonly t: number;
  readonly i: number;

  /**
   * Creates a new `BSONTimestamp`.
   *
   * @param t Unsigned 32-bit Unix timestamp in seconds.
   * @param i Unsigned 32-bit incrementing ordinal.
   */
  constructor(t: number, i: number) {
    if (!Number.isInteger(t) || t < 0 || t > 0xffffffff) {
      throw new Error(`Invalid BSON Timestamp t: ${t}`);
    }
    if (!Number.isInteger(i) || i < 0 || i > 0xffffffff) {
      throw new Error(`Invalid BSON Timestamp i: ${i}`);
    }
    this.t = t;
    this.i = i;
  }
}

const DEC128_EXPONENT_BIAS = 6176;
const DEC128_MAX_SIGNIFICAND = 9999999999999999999999999999999999n; // 10^34 - 1
const DEC128_RE = /^([+-])?(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/;

/**
 * BSON IEEE 754-2008 Decimal128 (BID, little-endian 16 bytes) value (`0x13`).
 */
export class BSONDecimal128 {
  readonly bytes: Uint8Array<ArrayBuffer>;

  /**
   * Creates a new `BSONDecimal128` from 16 little-endian BID bytes.
   *
   * @param bytes 16-byte IEEE 754-2008 Decimal128 buffer.
   */
  constructor(bytes: Uint8Array) {
    if (bytes.byteLength !== 16) {
      throw new Error(`Invalid BSON Decimal128 byte length: expected 16, got ${bytes.byteLength}`);
    }
    const copy = new Uint8Array(new ArrayBuffer(16));
    copy.set(bytes);
    this.bytes = copy;
  }

  /**
   * Parses a decimal string (including `"NaN"`, `"Infinity"`, and `"-Infinity"`) into a `BSONDecimal128`.
   *
   * @param input Decimal string representation to parse.
   */
  static fromString(input: string): BSONDecimal128 {
    const s = input.trim();
    const out = new Uint8Array(new ArrayBuffer(16));
    const dv = new DataView(out.buffer);

    if (s === "NaN" || s === "+NaN" || s === "-NaN") {
      // Quiet NaN: combination bits 11111 (0x7c00_0000_0000_0000)
      dv.setBigUint64(8, 0x7c00000000000000n, true);
      return new BSONDecimal128(out);
    }
    if (s === "Infinity" || s === "+Infinity" || s === "Inf" || s === "+Inf") {
      dv.setBigUint64(8, 0x7800000000000000n, true);
      return new BSONDecimal128(out);
    }
    if (s === "-Infinity" || s === "-Inf") {
      dv.setBigUint64(8, 0xf800000000000000n, true);
      return new BSONDecimal128(out);
    }

    const match = DEC128_RE.exec(s);
    if (!match) {
      throw new Error(`Invalid BSON Decimal128 string: ${input}`);
    }

    const negative = match[1] === "-";
    const intPart = match[2] ?? "";
    const fracPart = match[3] ?? match[4] ?? "";
    const expPart = match[5] ? Number.parseInt(match[5], 10) : 0;

    const digits = (intPart + fracPart).replace(/^0+/, "") || "0";
    let exp = expPart - fracPart.length;
    let coeff = BigInt(digits);

    if (coeff === 0n) {
      if (exp < -6176) exp = -6176;
      if (exp > 6111) exp = 6111;
    }
    else {
      // Clamp exponent range [-6176, 6111] by shifting trailing/leading zeros if possible
      while (exp > 6111 && coeff * 10n <= DEC128_MAX_SIGNIFICAND) {
        coeff *= 10n;
        exp--;
      }
      while (exp < -6176 && coeff % 10n === 0n) {
        coeff /= 10n;
        exp++;
      }
      if (coeff > DEC128_MAX_SIGNIFICAND || exp < -6176 || exp > 6111) {
        throw new Error(`BSON Decimal128 value out of range: ${input}`);
      }
    }

    const biasedExp = BigInt(exp + DEC128_EXPONENT_BIAS);
    const low = coeff & 0xffffffffffffffffn;
    const highCoeff = coeff >> 64n;
    const signBit = negative ? (1n << 63n) : 0n;
    const high = signBit | (biasedExp << 49n) | highCoeff;

    dv.setBigUint64(0, low, true);
    dv.setBigUint64(8, high, true);
    return new BSONDecimal128(out);
  }

  toString(): string {
    const dv = new DataView(this.bytes.buffer, this.bytes.byteOffset, 16);
    const low = dv.getBigUint64(0, true);
    const high = dv.getBigUint64(8, true);

    const negative = (high >> 63n) === 1n;
    const comb = (high >> 58n) & 0x1fn; // top 5 bits after sign

    // Special values: combination bits 11110 (Inf) or 11111 (NaN)
    if (comb === 0x1fn) {
      return "NaN";
    }
    if (comb === 0x1en) {
      return negative ? "-Infinity" : "Infinity";
    }

    let biasedExp: number;
    let significand: bigint;
    if ((comb & 0x18n) === 0x18n) {
      // 11xxx form: exponent is bits 60..47, significand is 100 || bits 46..0 || low (always > 10^34 - 1 -> treated as 0 per IEEE 754)
      biasedExp = Number((high >> 47n) & 0x3fffn);
      significand = 0n;
    }
    else {
      biasedExp = Number((high >> 49n) & 0x3fffn);
      significand = ((high & 0x1ffffffffffffn) << 64n) | low;
      if (significand > DEC128_MAX_SIGNIFICAND) {
        significand = 0n;
      }
    }

    const exp = biasedExp - DEC128_EXPONENT_BIAS;
    const digits = significand.toString();
    const adjExp = exp + digits.length - 1;
    const prefix = negative ? "-" : "";

    if (exp <= 0 && adjExp >= -6) {
      if (exp === 0) {
        return `${prefix}${digits}`;
      }
      const pos = digits.length + exp;
      if (pos > 0) {
        return `${prefix}${digits.slice(0, pos)}.${digits.slice(pos)}`;
      }
      return `${prefix}0.${"0".repeat(-pos)}${digits}`;
    }

    const mantissa = digits.length === 1 ? digits : `${digits[0]}.${digits.slice(1)}`;
    const expSign = adjExp >= 0 ? "+" : "";
    return `${prefix}${mantissa}E${expSign}${adjExp}`;
  }
}

/**
 * BSON Regular Expression value (`0x0B`).
 */
export class BSONRegExp {
  readonly pattern: string;
  readonly options: string;

  /**
   * Creates a new `BSONRegExp`.
   *
   * @param pattern Regular expression pattern string.
   * @param options Optional regular expression flags string.
   */
  constructor(pattern: string, options = "") {
    this.pattern = pattern;
    this.options = [...options].sort().join("");
  }

  toRegExp(): RegExp {
    return new RegExp(this.pattern, this.options);
  }
}

/**
 * BSON JavaScript Code (`0x0D`) or JavaScript Code with Scope (`0x0F`).
 */
export class BSONCode {
  readonly code: string;
  readonly scope?: Record<string, unknown>;

  /**
   * Creates a new `BSONCode`.
   *
   * @param code JavaScript source string.
   * @param scope Optional scope document for JavaScript Code with Scope.
   */
  constructor(code: string, scope?: Record<string, unknown>) {
    this.code = code;
    if (scope !== undefined) {
      this.scope = scope;
    }
  }
}

/**
 * BSON MinKey value (`0xFF`).
 */
export class BSONMinKey {}

/**
 * BSON MaxKey value (`0x7F`).
 */
export class BSONMaxKey {}

/**
 * Deprecated BSON Symbol value (`0x0E`).
 */
export class BSONSymbol {
  readonly value: string;

  /**
   * Creates a new `BSONSymbol`.
   *
   * @param value Symbol string value.
   */
  constructor(value: string) {
    this.value = value;
  }
}

/**
 * Deprecated BSON DBPointer value (`0x0C`).
 */
export class BSONDBPointer {
  readonly namespace: string;
  readonly oid: BSONObjectId;

  /**
   * Creates a new `BSONDBPointer`.
   *
   * @param namespace Target namespace string.
   * @param oid Referenced `BSONObjectId`.
   */
  constructor(namespace: string, oid: BSONObjectId) {
    this.namespace = namespace;
    this.oid = oid;
  }
}
