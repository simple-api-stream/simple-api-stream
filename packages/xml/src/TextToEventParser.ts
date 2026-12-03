import type { SimpleApiParser } from "@simple-api-stream/core";
import {
  CdataEvent,
  CommentEvent,
  EndElementEvent,
  StartElementEvent,
  TextEvent,
  XMLDeclarationEvent,
  XMLStylesheetDeclarationEvent,
  DoctypeSimpleEvent,
  DoctypePublicEvent,
  DoctypeSystemEvent,
  ProcessingInstructionEvent,
  StartDocumentEvent,
  EndDocumentEvent,
} from "./event/index.js";
import type { SAXHandler } from "./interface/index.js";
import { assertIsTrue, toErrorMessage, unescape } from "./utils/index.js";

const CDATA_PREFIX = "<![CDATA[";
const CDATA_SUFFIX = "]]>";
const BLOCK_PREFIX = "<";
const DOCTYPE_PREFIX = "<!DOCTYPE";
const DOCTYPE_BLOCK_START = "[";
const DOCTYPE_BLOCK_SUFFIX = "]>";
const BLOCK_SUFFIX = ">";
const PROCESSING_INSTRUCTION_PREFIX = "<?";
const PROCESSING_INSTRUCTION_SUFFIX = "?>";
const COMMENT_PREFIX = "<!--";
const COMMENT_SUFFIX = "-->";

type Status = {
  get buffer(): string
  get state(): string
  get acc(): string
  get openDocumented(): boolean
};

/**
 * Error thrown by `TextToEventParser` when malformed XML syntax or an unexpected state is encountered.
 */
export class TextToEventParserError extends Error implements Status {
  /**
   * Creates a new `TextToEventParserError`.
   * @param message The error message.
   * @param status Snapshot of the parser state at the time of the error.
   * @param options Standard `ErrorOptions` (such as `cause`).
   */
  constructor(message: string, status: Status, options?: ErrorOptions) {
    super(message, options);
    this.name = "TextToEventParserError";
    this.buffer = status.buffer;
    this.state = status.state;
    this.acc = status.acc;
    this.openDocumented = status.openDocumented;
  }

  buffer: string;
  state: string;
  acc: string;
  openDocumented: boolean;
}

/**
 * Streaming XML parser that emits SAX events to a handler as text chunks are enqueued.
 */
export class TextToEventParser implements SimpleApiParser<string> {
  #buffer: string = "";
  #handler: Partial<SAXHandler>;
  #acc: string = "";
  #cursor: number = 0;
  #openDocumented: boolean = false;
  #skipDocument: boolean;
  #multiple: boolean;
  #hasRootElement: boolean = false;
  #tagStack: string[] = [];
  #factor!: (flush: boolean) => { required?: true };
  #stateName: string = "text";

  #setFactor(factor: (flush: boolean) => { required?: true }, name: string) {
    this.#factor = factor;
    this.#stateName = name;
  }

  /**
   * Returns the current unparsed text buffer.
   */
  get buffer() {
    return this.#buffer;
  }

  /**
   * Returns the current parser state name.
   */
  get state() {
    return this.#stateName;
  }

  /**
   * Returns the current accumulated token string.
   */
  get acc() {
    return this.#acc;
  }

  #status(): Status {
    return {
      buffer: this.#buffer,
      state: this.state,
      acc: this.#acc,
      openDocumented: this.#openDocumented,
    };
  }

  /**
   * Returns the current parser status snapshot.
   */
  get status() {
    return this.#status();
  }

  /**
   * Creates a new `TextToEventParser`.
   * @param options Parser configuration including the event handler and parsing flags.
   * @param options.handler SAX event handler callbacks.
   * @param options.skipDocument Whether to omit `startDocument` and `endDocument` events (defaults to `false`).
   * @param options.multiple Whether to allow multiple root elements (defaults to `false`).
   */
  constructor({ handler, skipDocument, multiple }: { handler: Partial<SAXHandler>, skipDocument?: boolean, multiple?: boolean }) {
    this.#handler = handler;
    this.#setFactor(this.#text, "text");
    this.#skipDocument = skipDocument ?? false;
    this.#multiple = multiple ?? false;
  }

  /**
   * Appends an XML text chunk and parses available characters, emitting SAX events.
   * @param chunk The XML text chunk to parse.
   */
  enqueue(chunk: string) {
    this.#buffer += chunk;
    this.#parseBuffer();
  }

  /**
   * Finalizes parsing of any remaining buffered characters and emits closing events.
   */
  flush() {
    this.#parseBuffer(true);
  }

  /**
   * Forwards an error reason to the handler's `onError` callback.
   * @param reason The error reason to report.
   */
  error(reason: unknown) {
    this.#handler?.onError?.(reason);
  }

  /**
   * make error new SimpleSAXParseXMLBufferError
   * @param message error message
   * @param options error option
   * @returns
   */
  #makeError(message: string | Error, options?: ConstructorParameters<typeof Error>[1]) {
    ({ message, options } = toErrorMessage(message, options));
    return new TextToEventParserError(message, this.#status(), options);
  }

  /**
   * make not complete error
   * @returns
   */
  #makeNotCompleteError() {
    return this.#makeError(`not complete syntax error. buffer:${this.#buffer}`);
  }

  #startDocument() {
    if (this.#openDocumented) return;
    if (!this.#skipDocument)
      this.#handler.onStartDocument?.(new StartDocumentEvent());
    this.#openDocumented = true;
  }

  #endDocument() {
    if (!this.#openDocumented) return;
    if (!this.#skipDocument)
      this.#handler.onEndDocument?.(new EndDocumentEvent());
    this.#openDocumented = false;
  }

  /**
   * make syntax error
   * @param message
   * @param source
   * @returns
   */
  #makeSyntaxError(message: string, source: string) {
    const error = this.#makeError(`${message}: ${source}`);
    (error as unknown as Record<string, unknown>).syntax = source;
    return error;
  }

  #parseBuffer(flush: boolean = false): void {
    try {
      this.#cursor = 0;
      while (this.#cursor < this.#buffer.length) {
        const { required } = this.#factor(flush);
        if (required)
          if (flush) throw this.#makeNotCompleteError();
          else return;
      }
      if (flush && this.#acc.trim() !== "") {
        const text = unescape(this.#acc);
        this.#startDocument();
        this.#handler.onText?.(new TextEvent(text));
        this.#acc = "";
      }
      if (flush) {
        if (this.#tagStack.length > 0) {
          throw this.#makeNotCompleteError();
        }
        this.#acc = "";
        this.#endDocument();
      }
      this.#buffer = "";
      return;
    }
    catch (err: unknown) {
      this.#handler.onError?.(err instanceof Error
        ? err
        : this.#makeError(String(err), { cause: err }));
      return;
    }
  }

  // #region factors
  #text(): { required?: true } {
    const nextOpen = this.#buffer.indexOf(BLOCK_PREFIX, this.#cursor);
    if (nextOpen === -1) {
      this.#acc += this.#buffer.slice(this.#cursor);
      this.#cursor = this.#buffer.length;
      return {};
    }

    this.#acc += this.#buffer.slice(this.#cursor, nextOpen);
    if (this.#acc.trim() !== "") {
      this.#startDocument();
      this.#handler.onText?.(new TextEvent(unescape(this.#acc)));
    }

    this.#cursor = nextOpen;
    this.#acc = "";

    const remaining = this.#buffer.slice(this.#cursor);
    const remainingUpper = remaining.toUpperCase();

    if (remaining.startsWith(COMMENT_PREFIX)) {
      this.#setFactor(this.#comment, "comment");
    }
    else if (remaining.startsWith(CDATA_PREFIX)) {
      this.#setFactor(this.#cdata, "cdata");
    }
    else if (remainingUpper.startsWith(DOCTYPE_PREFIX)) {
      this.#setFactor(this.#doctype, "doctype");
    }
    else if (remaining.startsWith(PROCESSING_INSTRUCTION_PREFIX)) {
      this.#setFactor(this.#processingInstruction, "processingInstruction");
    }
    else if (
      CDATA_PREFIX.startsWith(remaining)
      || DOCTYPE_PREFIX.startsWith(remainingUpper)
      || COMMENT_PREFIX.startsWith(remaining)
      || PROCESSING_INSTRUCTION_PREFIX.startsWith(remaining)
    ) {
      this.#buffer = this.#buffer.slice(this.#cursor); // Incomplete token
      return { required: true };
    }
    else {
      this.#setFactor(this.#tag, "tag");
    }
    return {};
  }

  #comment(): { required?: true } {
    const end = this.#buffer.indexOf(COMMENT_SUFFIX, this.#cursor);
    if (end < 0) {
      this.#buffer = this.#buffer.slice(this.#cursor);
      return { required: true };
    }
    const content = this.#buffer.slice(this.#cursor + COMMENT_PREFIX.length, end);
    this.#startDocument();
    this.#handler.onComment?.(new CommentEvent(content));
    this.#cursor = end + COMMENT_SUFFIX.length;
    this.#setFactor(this.#text, "text");
    return {};
  }

  #cdata(): { required?: true } {
    const end = this.#buffer.indexOf(CDATA_SUFFIX, this.#cursor);
    if (end < 0) {
      this.#buffer = this.#buffer.slice(this.#cursor);
      return { required: true };
    }
    const content = this.#buffer.slice(this.#cursor + CDATA_PREFIX.length, end);
    this.#startDocument();
    this.#handler.onCdata?.(new CdataEvent(content));
    this.#cursor = end + CDATA_SUFFIX.length;
    this.#setFactor(this.#text, "text");
    return {};
  }

  #doctype(): { required?: true } {
    const endBracket = this.#buffer.indexOf(DOCTYPE_BLOCK_SUFFIX, this.#cursor);
    const blockStart = this.#buffer.indexOf(DOCTYPE_BLOCK_START, this.#cursor);
    const endBlock = this.#buffer.indexOf(BLOCK_SUFFIX, this.#cursor);

    const mode = endBlock < 0 ? undefined : 0 <= blockStart && blockStart < endBlock ? "block" : "simple";

    if (mode === "simple" && 0 <= endBlock) {
      const next = endBlock + BLOCK_SUFFIX.length;
      const content = this.#buffer.slice(this.#cursor, next);
      this.#startDocument();
      this.#handler.onDoctype?.(this.#parseDoctype(content));
      this.#cursor = next;
      this.#acc = "";
      this.#setFactor(this.#text, "text");
      return {};
    }
    if (mode === "block" && 0 <= endBracket) {
      const next = endBracket + DOCTYPE_BLOCK_SUFFIX.length;
      const content = this.#buffer.slice(this.#cursor, next);
      this.#startDocument();
      this.#handler.onDoctype?.(this.#parseDoctype(content));
      this.#cursor = next;
      this.#acc = "";
      this.#setFactor(this.#text, "text");
      return {};
    }
    this.#buffer = this.#buffer.slice(this.#cursor);
    return { required: true };
  }

  #processingInstruction(): { required?: true } {
    const end = this.#buffer.indexOf(PROCESSING_INSTRUCTION_SUFFIX, this.#cursor);
    if (end === -1) {
      this.#buffer = this.#buffer.slice(this.#cursor);
      return { required: true };
    }
    const acc = this.#buffer.slice(this.#cursor, end);
    const piMatch = /^<\?([\p{L}_:][\p{L}\p{N}_:.-]*)(?:\s+([\s\S]*))?$/u.exec(acc);
    if (!piMatch) throw this.#makeSyntaxError(`syntax error processing instruction: ${acc}`, acc);
    const [, target, data = ""] = piMatch;
    const event = ((target, data) => {
      if (target === "xml" || target === "xml-stylesheet") {
        const attrs = this.#parseAttributes(data);
        if (target === "xml") {
          const version = attrs.version ?? "1.0";
          const encoding = attrs.encoding ?? "UTF-8";
          const standalone = (attrs.standalone ?? "yes") as "yes" | "no";
          return new XMLDeclarationEvent({
            target,
            version,
            encoding,
            standalone,
          });
        }
        else {
          const contentType = attrs.type;
          const href = attrs.href;
          if (contentType && href) {
            return new XMLStylesheetDeclarationEvent({
              target,
              contentType,
              href,
            });
          }
          throw this.#makeSyntaxError(`Invalid xml-stylesheet declaration: ${acc}`, acc);
        }
      }
      else {
        return new ProcessingInstructionEvent(
          target,
          data,
        );
      }
    })(target, data);

    this.#startDocument();
    this.#handler.onProcessingInstruction?.(
      event,
    );
    this.#cursor = end + PROCESSING_INSTRUCTION_SUFFIX.length;
    this.#setFactor(this.#text, "text");
    return {};
  }

  #findTagEnd(start: number): number {
    let quote: "\"" | "'" | null = null;
    for (let i = start + 1; i < this.#buffer.length; i++) {
      const ch = this.#buffer[i];
      if (quote !== null) {
        if (ch === quote) quote = null;
      }
      else if (ch === "\"" || ch === "'") {
        quote = ch;
      }
      else if (ch === BLOCK_SUFFIX) {
        return i;
      }
    }
    return -1;
  }

  #tag(): { required?: true } {
    const end = this.#findTagEnd(this.#cursor);
    if (end === -1) {
      this.#buffer = this.#buffer.slice(this.#cursor);
      return { required: true };
    }
    const acc = this.#buffer.slice(this.#cursor, end + BLOCK_SUFFIX.length);
    {
      const { start, end } = this.#parseTag(acc);
      if (start) {
        if (!this.#multiple && this.#tagStack.length === 0) {
          if (this.#hasRootElement) {
            throw this.#makeSyntaxError("Multiple root elements are not allowed", acc);
          }
          this.#hasRootElement = true;
        }
        this.#startDocument();
        if (!start.selfClosing) {
          this.#tagStack.push(start.tagName);
        }
        this.#handler.onStartElement?.(start);
      }
      if (end) {
        if (!start) {
          const expected = this.#tagStack.pop();
          if (expected !== end.tagName) {
            throw this.#makeSyntaxError(
              expected === undefined
                ? `Unexpected closing tag </${end.tagName}>`
                : `Mismatched closing tag: expected </${expected}>, got </${end.tagName}>`,
              acc,
            );
          }
        }
        this.#handler.onEndElement?.(end);
      }
    }
    this.#cursor = end + BLOCK_SUFFIX.length;
    this.#setFactor(this.#text, "text");
    this.#acc = "";
    return {};
  }
  // #endregion

  #parseAttributes(source: string): Record<string, string> {
    const attrs: Record<string, string> = {};
    const attrRegex = /\s*([\p{L}_:][\p{L}\p{N}_:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/gu;
    let match: RegExpExecArray | null;
    while ((match = attrRegex.exec(source))) {
      const [, key, val1, val2] = match;
      attrs[key] = val1 ?? val2;
    }
    return attrs;
  }

  #parseDoctype(source: string) {
    const matches = /^<![Dd][Oo][Cc][Tt][Yy][Pp][Ee]\s+(?<root>[^\s]+)(?:\s+(?<dtdType>[Pp][Uu][Bb][Ll][Ii][Cc]|[Ss][Yy][Ss][Tt][Ee][Mm]))?(?:\s+"(?<uri1>[^"]+)")?(?:\s+"(?<uri2>[^"]+)")?(?:\s+\[(?<declarations>[\S\s]+)\])?>$/m.exec(source);
    if (!matches)
      throw this.#makeSyntaxError("Invalid doctype syntax", source);
    const { root, dtdType: dtdType_, uri1, uri2, declarations: declarations_ } = matches.groups!;
    const dtdType = dtdType_?.toUpperCase();
    const declarations = ((declarations) => {
      if ((declarations?.length ?? 0) === 0) return undefined;
      return Array.from(next(/<![^>]+>/gmu, declarations), r => r[0]);
    })(declarations_);
    if (dtdType === "PUBLIC")
      return new DoctypePublicEvent(root, {
        dtdType,
        identifier: uri1,
        uri: uri2,
        declarations,
      });
    if (dtdType === "SYSTEM")
      return new DoctypeSystemEvent(root, {
        dtdType,
        uri: uri1,
        declarations,
      });
    return new DoctypeSimpleEvent(root, {
      declarations,
    });
  }

  #parseTag(source: string): { start?: StartElementEvent, end?: EndElementEvent } {
    const trimmed = source.trim();
    if (trimmed.startsWith("</")) {
      const closeMatch = /^<\/([\p{L}_:][\p{L}\p{N}_:.-]*)\s*>$/u.exec(trimmed);
      if (!closeMatch)
        throw this.#makeSyntaxError("tag", source);
      return { end: new EndElementEvent(closeMatch[1]) };
    }

    const openMatch = /^<([\p{L}_:][\p{L}\p{N}_:.-]*)([\s\S]*?)(\/?)>$/u.exec(trimmed);
    if (!openMatch)
      throw this.#makeSyntaxError("tag", source);

    const [, tagName, attrStrRaw, selfCloseSlash] = openMatch;
    const isSelfClosing = selfCloseSlash === "/";

    const attrs: Record<string, string> = {};
    let match: RegExpExecArray | null;
    const attrRegex = /\s+([\p{L}_:][\p{L}\p{N}_:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/uy;
    let prevIndex = 0;

    while ((match = attrRegex.exec(attrStrRaw))) {
      const [, key, val1, val2] = match;
      Reflect.defineProperty(attrs, key, {
        value: unescape(val1 ?? val2),
        writable: true,
        enumerable: true,
        configurable: true,
      });
      prevIndex = attrRegex.lastIndex;
    }

    const remaining = attrStrRaw.slice(prevIndex).trim();
    if (remaining.length > 0) {
      throw this.#makeSyntaxError("Invalid or unquoted attribute syntax near", remaining);
    }

    const start = new StartElementEvent(tagName, attrs, isSelfClosing);
    if (isSelfClosing) {
      const end = new EndElementEvent(tagName);
      return { start, end };
    }
    return { start };
  }
}

/** iterate Regexp.exec */
function* next(regexp: RegExp, source: string) {
  assertIsTrue(regexp.global);
  let result: RegExpExecArray | null;
  while ((result = regexp.exec(source)) !== null) {
    yield result;
  };
}
