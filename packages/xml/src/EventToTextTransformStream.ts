import type { CdataSAXEventInterface, CommentSAXEventInterface, DoctypeSAXEventInterface, EndElementSAXEventInterface, SAXEventInterface, StartElementSAXEventInterface, TextSAXEventInterface, ProcessingInstructionSAXEventInterface, StartDocumentSAXEventInterface, EndDocumentSAXEventInterface } from "./event-interface/index.js";
import { assertIsTrue, escape, toErrorMessage } from "./utils/index.js";

const CDATA_PREFIX = "<![CDATA[";
const CDATA_SUFFIX = "]]>";
const BLOCK_PREFIX = "<";
const BLOCK_SUFFIX = ">";
const DOCTYPE_PREFIX = "<!DOCTYPE";
const DOCTYPE_BLOCK_START = "[";
const DOCTYPE_BLOCK_SUFFIX = "]>";
const PROCESSING_INSTRUCTION_PREFIX = "<?";
const PROCESSING_INSTRUCTION_SUFFIX = "?>";
const COMMENT_PREFIX = "<!--";
const COMMENT_SUFFIX = "-->";

const summarize = Object.freeze({
  /** default type: minimal (emit per event) */
  default: "default",
  /** Emit per element (from `startElement` to `endElement`) */
  element: "element",
  /** Emit per document (from `startDocument` to `endDocument`) */
  document: "document",
} as const);
type Summarize = typeof summarize[keyof typeof summarize];

/**
 * Configuration options for `EventToTextTransformStream`.
 */
export type EventToTextTransformStreamOptions = {
  /**
   * indent size or indent character
   */
  indent: number | string
  /** Line separator appended after serialized XML blocks (default: `""`). */
  lineBreak: string
  /** Buffering unit for emitted XML text chunks: `"default"` (per event), `"element"`, `"document"`, or `boolean` (`true` maps to `"document"`). */
  summarize: boolean | Summarize
};

type Status = {
  get options(): Partial<EventToTextTransformStreamOptions> | undefined
  get starts(): (StartElementSAXEventInterface | StartDocumentSAXEventInterface)[]
  get prefix(): string
  get suffix(): string
  get summarize(): Summarize
  get parts(): string[]
};

/**
 * Error thrown by `EventToTextTransformStream` when an invalid SAX event sequence is encountered during serialization.
 */
export class EventToTextTransformStreamError extends Error implements Status {
  /**
   * Creates a new `EventToTextTransformStreamError`.
   * @param message The error message.
   * @param status Snapshot of the serializer state at the time of the error.
   * @param options Standard `ErrorOptions` (such as `cause`).
   */
  constructor(message: string, status: Status, options?: ErrorOptions) {
    super(message, options);
    this.name = "EventToTextTransformStreamError";
    this.options = status.options;
    this.starts = status.starts;
    this.prefix = status.prefix;
    this.suffix = status.suffix;
    this.summarize = status.summarize;
    this.parts = status.parts;
  }

  options: Partial<EventToTextTransformStreamOptions> | undefined;
  starts: (StartElementSAXEventInterface | StartDocumentSAXEventInterface)[];
  prefix: string;
  suffix: string;
  summarize: Summarize;
  parts: string[];
}

/**
 * A `TransformStream` that converts a stream of `SAXEventInterface` objects
 * into well-formed XML text.
 *
 * This class is part of the SimpleSAX toolchain and allows serialized
 * reconstruction of XML data from SAX-style events such as element start/end,
 * character data, comments, CDATA sections, doctype declarations, and
 * processing instructions.
 *
 * ## Features:
 * - Pretty-prints output with configurable indentation and line breaks.
 * - Escapes special characters in text and attributes.
 * - Validates tag name matching for start and end elements.
 * - Supports self-closing tags and internal DTD subsets.
 *
 * ## Options:
 * - `indent`: Number of spaces or a string used for each indentation level.
 * - `lineBreak`: Line separator to use after each XML block (e.g., `"\n"`).
 *
 * ## Example:
 * ```ts
 * const transform = new EventToTextTransformStream({ indent: 2, lineBreak: "\n" });
 * readable.pipeThrough(transform).pipeTo(writable);
 * ```
 *
 * @throws {EventToTextTransformStreamError} If an unexpected structure or mismatch occurs.
 */
export class EventToTextTransformStream extends TransformStream<SAXEventInterface, string> {
  #options?: Partial<EventToTextTransformStreamOptions>;
  #prefix: string;
  #suffix: string;
  #starts: (StartElementSAXEventInterface | StartDocumentSAXEventInterface)[];
  #summarize: Summarize;
  #controller: TransformStreamDefaultController<string>;
  #parts: string[] = [];
  /**
   * Creates a new `EventToTextTransformStream`.
   * @param options Optional XML serialization options.
   */
  constructor(options?: Partial<EventToTextTransformStreamOptions>) {
    let controller_!: TransformStreamDefaultController<string>;
    super({
      start: (controller) => {
        controller_ = controller;
      },
      transform: (chunk) => {
        this.#enqueue(chunk);
      },
      flush: () => this.#flush(),
    });
    this.#options = options;
    this.#starts = [];
    this.#suffix = options?.lineBreak ?? "";
    this.#prefix = this.#makeIndent();
    this.#summarize = this.#toSummarize(options?.summarize);
    this.#controller = controller_;
  }

  #toSummarize(value?: EventToTextTransformStreamOptions["summarize"]): Summarize {
    if (typeof value === "boolean") return value ? summarize.document : summarize.default;
    if (!value) return summarize.default;
    return value;
  }

  #status(): Status {
    return {
      options: structuredClone(this.#options),
      starts: structuredClone(this.#starts),
      prefix: this.#prefix,
      suffix: this.#suffix,
      summarize: this.#summarize,
      parts: structuredClone(this.#parts),
    };
  }

  /**
   * Returns the current serializer status snapshot.
   */
  get status() {
    return this.#status();
  }

  #makeError(message: string | Error, options?: ErrorOptions) {
    ({ message, options } = toErrorMessage(message, options));
    return new EventToTextTransformStreamError(message, this.#status(), options);
  }

  /**
   * make not complete error
   * @returns
   */
  #makeNotCompleteError() {
    return this.#makeError(`not complete error.`);
  }

  #makeIndent(num: number = 0) {
    assertIsTrue(num >= 0, "num is required 0 or later");
    const indent = this.#options?.indent;
    if (indent === undefined) return "";
    const depth = this.#starts.filter(v => v.name === "startElement").length + num;
    const unit = typeof indent === "string" ? indent : indent > 0 ? " ".repeat(indent) : "";
    return unit.repeat(depth);
  }

  #flush() {
    if (this.#starts.length === 0) {
      if (this.#summarize === summarize.element && this.#parts.length > 0) {
        this.#flushParts();
      }
      if (this.#parts.length === 0) return;
    }
    throw this.#makeNotCompleteError();
  }

  #enqueue(chunk: SAXEventInterface): void {
    try {
      const str = this.#next(chunk);
      if (typeof str === "string") this.#parts.push(str);

      if (this.#summarize === summarize.default) {
        // Emit immediately for each event
        while (this.#parts.length > 0) {
          this.#controller.enqueue(this.#parts.shift());
        }
      }
      else if (this.#summarize === summarize.element) {
        if (chunk.name === "endElement"
          && this.#starts.filter(v => v.name === "startElement").length === 0)
          this.#flushParts();
      }
      else {
        if (chunk.name === "endDocument"
          && this.#starts.filter(v => v.name === "startDocument").length === 0)
          this.#flushParts();
      }
    }
    catch (e) {
      this.#controller.error(e);
      throw e;
    }
  }

  #flushParts() {
    const xml = this.#parts.join("");
    this.#parts = [];
    this.#controller.enqueue(xml);
  }

  #next(chunk: SAXEventInterface): string | undefined {
    switch (chunk.name) {
      case "cdata":
        return this.#cdata(chunk);
      case "comment":
        return this.#comment(chunk);
      case "processingInstruction":
        return this.#processingInstruction(chunk);
      case "doctype":
        return this.#doctype(chunk);
      case "text":
        return this.#text(chunk);
      case "startElement":
        return this.#startElement(chunk);
      case "endElement":
        return this.#endElement(chunk);
      case "startDocument":
        return this.#startDocument(chunk);
      case "endDocument":
        return this.#endDocument(chunk);
    }
  }

  #cdata(chunk: CdataSAXEventInterface) {
    if (chunk.cdata.includes(CDATA_SUFFIX)) {
      throw this.#makeError("CDATA content cannot contain ]]>");
    }
    return `${this.#prefix}${CDATA_PREFIX}${chunk.cdata}${CDATA_SUFFIX}${this.#suffix}`;
  }

  #comment(chunk: CommentSAXEventInterface) {
    if (chunk.comment.includes("--") || chunk.comment.endsWith("-")) {
      throw this.#makeError("Comment content cannot contain -- or end with -");
    }
    return `${this.#prefix}${COMMENT_PREFIX}${chunk.comment}${COMMENT_SUFFIX}${this.#suffix}`;
  }

  #doctype(chunk: DoctypeSAXEventInterface) {
    const joins: string[] = [];
    joins.push(DOCTYPE_PREFIX);
    joins.push(chunk.root);
    if (chunk.dtdType === "PUBLIC") {
      joins.push("PUBLIC");
      joins.push(`"${chunk.identifier}"`);
      if (chunk.uri !== undefined)
        joins.push(`"${chunk.uri}"`);
    }
    else if (chunk.dtdType === "SYSTEM") {
      joins.push("SYSTEM");
      joins.push(`"${chunk.uri}"`);
    }
    if (chunk.declarations && chunk.declarations.length > 0) {
      const indent = this.#makeIndent(1);
      joins.push(DOCTYPE_BLOCK_START);
      joins.push(`${indent}${chunk.declarations.join(`${this.#suffix}${indent}`)}`);
      return `${this.#prefix}${joins.join(" ")}${DOCTYPE_BLOCK_SUFFIX}${this.#suffix}`;
    }
    return `${this.#prefix}${joins.join(" ")}${BLOCK_SUFFIX}${this.#suffix}`;
  }

  #text(chunk: TextSAXEventInterface) {
    return `${this.#prefix}${escape(chunk.text)}${this.#suffix}`;
  }

  #processingInstruction(chunk: ProcessingInstructionSAXEventInterface) {
    if (chunk.data.includes(PROCESSING_INSTRUCTION_SUFFIX)) {
      throw this.#makeError("Processing instruction data cannot contain ?>");
    }
    const joins: string[] = [];
    joins.push(`${PROCESSING_INSTRUCTION_PREFIX}${chunk.target}`);
    joins.push(`${chunk.data}`);
    joins.push(PROCESSING_INSTRUCTION_SUFFIX);
    return `${this.#prefix}${joins.join(" ")}${this.#suffix}`;
  }

  #startElement(chunk: StartElementSAXEventInterface) {
    const joins: string[] = [];
    joins.push(`${BLOCK_PREFIX}${chunk.tagName}`);
    if (chunk.attrs)
      for (const [key, value] of Object.entries(chunk.attrs))
        joins.push(`${key}="${escape(value)}"`);
    const indent = this.#prefix;
    this.#starts.push(chunk);
    if (chunk.selfClosing) {
      return `${indent}${joins.join(" ")}/${BLOCK_SUFFIX}${this.#suffix}`;
    }
    this.#prefix = this.#makeIndent();
    return `${indent}${joins.join(" ")}${BLOCK_SUFFIX}${this.#suffix}`;
  }

  #endElement(chunk: EndElementSAXEventInterface) {
    const endTagName = chunk.tagName;
    const start = this.#starts.pop();
    this.#prefix = this.#makeIndent();
    if (!start || start.name === "startDocument") {
      const error = this.#makeError(`mismatch startElement not found. endTagName: ${endTagName}`);
      Object.assign(error as unknown as Record<string, unknown>, {
        endTagName,
        chunk,
      });
      throw error;
    }
    const startTagName = start.tagName;
    if (startTagName !== endTagName) {
      const error = this.#makeError(`mismatch startElement tagName ${startTagName} / endTagName ${endTagName}`);
      Object.assign(error as unknown as Record<string, unknown>, {
        startTagName,
        endTagName,
        chunk,
        start,
      });
      throw error;
    }
    if (start.selfClosing) return undefined;
    return `${this.#prefix}${BLOCK_PREFIX}/${chunk.tagName}${BLOCK_SUFFIX}${this.#suffix}`;
  }

  #startDocument(chunk: StartDocumentSAXEventInterface) {
    this.#starts.push(chunk);
    return undefined;
  }

  #endDocument(chunk: EndDocumentSAXEventInterface) {
    const start = this.#starts.pop();
    if (!start || start.name === "startElement") {
      const error = this.#makeError(`mismatch startDocument not found.`);
      Object.assign(error as unknown as Record<string, unknown>, {
        chunk,
      });
      throw error;
    }
    return undefined;
  }
}
