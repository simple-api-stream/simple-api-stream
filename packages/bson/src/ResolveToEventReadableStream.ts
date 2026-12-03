import {
  EndArrayEvent,
  EndCodeWithScopeEvent,
  EndDocumentEvent,
  EndMapEvent,
  KeyEvent,
  StartArrayEvent,
  StartCodeWithScopeEvent,
  StartDocumentEvent,
  StartMapEvent,
  ValueBinaryEvent,
  ValueBooleanEvent,
  ValueDBPointerEvent,
  ValueDateTimeEvent,
  ValueDecimal128Event,
  ValueDoubleEvent,
  ValueInt32Event,
  ValueInt64Event,
  ValueJavaScriptEvent,
  ValueMaxKeyEvent,
  ValueMinKeyEvent,
  ValueNullEvent,
  ValueObjectIdEvent,
  ValueRegExpEvent,
  ValueStringEvent,
  ValueSymbolEvent,
  ValueTimestampEvent,
  ValueUndefinedEvent,
} from "./event/index.js";
import type { SABEventInterface } from "./event-interface/index.js";
import type { SABResolver } from "./interface/index.js";

/**
 * A `ReadableStream` that allows programmatic emission of SAB events via `SABResolver` methods.
 */
export class ResolveToEventReadableStream
  extends ReadableStream<SABEventInterface>
  implements SABResolver, Disposable {
  #controller: ReadableStreamDefaultController<SABEventInterface>;
  #closed = false;

  /**
   * Creates a new `ResolveToEventReadableStream`.
   *
   * @param resolver Optional callback invoked with this resolver to emit events and auto-close the stream.
   */
  constructor(resolver?: (resolve: SABResolver) => void | Promise<void>) {
    let controller_!: ReadableStreamDefaultController<SABEventInterface>;
    super({
      start: (controller) => {
        controller_ = controller;
      },
      cancel: () => {
        this.#closed = true;
      },
    });
    this.#controller = controller_;

    if (resolver) {
      Promise.resolve()
        .then(() => resolver(this))
        .then(
          () => {
            this.close();
          },
          (err) => {
            if (!this.#closed) {
              this.#closed = true;
              this.#controller.error(err);
            }
          },
        );
    }
  }

  startDocument(): void {
    this.#controller.enqueue(new StartDocumentEvent());
  }

  endDocument(): void {
    this.#controller.enqueue(new EndDocumentEvent());
  }

  startMap(): void {
    this.#controller.enqueue(new StartMapEvent());
  }

  endMap(): void {
    this.#controller.enqueue(new EndMapEvent());
  }

  startArray(): void {
    this.#controller.enqueue(new StartArrayEvent());
  }

  endArray(): void {
    this.#controller.enqueue(new EndArrayEvent());
  }

  /**
   * Emits a document key event.
   *
   * @param value Element key string.
   */
  key(value: string): void {
    this.#controller.enqueue(new KeyEvent(value));
  }

  /**
   * Emits a 64-bit IEEE 754 floating-point value event.
   *
   * @param value Double-precision number value.
   */
  valueDouble(value: number): void {
    this.#controller.enqueue(new ValueDoubleEvent(value));
  }

  /**
   * Emits a UTF-8 string value event.
   *
   * @param value String value.
   */
  valueString(value: string): void {
    this.#controller.enqueue(new ValueStringEvent(value));
  }

  /**
   * Emits a BSON Binary value event.
   *
   * @param value Binary payload bytes.
   * @param subtype Optional BSON binary subtype byte (default: `0`).
   */
  valueBinary(value: Uint8Array, subtype = 0): void {
    this.#controller.enqueue(new ValueBinaryEvent(value, subtype));
  }

  valueUndefined(): void {
    this.#controller.enqueue(new ValueUndefinedEvent());
  }

  /**
   * Emits a 12-byte BSON ObjectId value event.
   *
   * @param value 12-byte ObjectId buffer.
   */
  valueObjectId(value: Uint8Array): void {
    this.#controller.enqueue(new ValueObjectIdEvent(value));
  }

  /**
   * Emits a boolean value event.
   *
   * @param value Boolean value.
   */
  valueBoolean(value: boolean): void {
    this.#controller.enqueue(new ValueBooleanEvent(value));
  }

  /**
   * Emits a BSON UTC DateTime value event.
   *
   * @param value Milliseconds since the Unix epoch as a signed 64-bit integer.
   */
  valueDateTime(value: bigint): void {
    this.#controller.enqueue(new ValueDateTimeEvent(value));
  }

  valueNull(): void {
    this.#controller.enqueue(new ValueNullEvent());
  }

  /**
   * Emits a BSON RegExp value event.
   *
   * @param pattern Regular expression pattern string.
   * @param options Optional regular expression flags string.
   */
  valueRegExp(pattern: string, options = ""): void {
    this.#controller.enqueue(new ValueRegExpEvent(pattern, options));
  }

  /**
   * Emits a deprecated BSON DBPointer value event.
   *
   * @param namespace Target namespace string.
   * @param oid 12-byte ObjectId buffer.
   */
  valueDBPointer(namespace: string, oid: Uint8Array): void {
    this.#controller.enqueue(new ValueDBPointerEvent(namespace, oid));
  }

  /**
   * Emits a BSON JavaScript code value event.
   *
   * @param code JavaScript source string.
   */
  valueJavaScript(code: string): void {
    this.#controller.enqueue(new ValueJavaScriptEvent(code));
  }

  /**
   * Emits a deprecated BSON Symbol value event.
   *
   * @param value Symbol string value.
   */
  valueSymbol(value: string): void {
    this.#controller.enqueue(new ValueSymbolEvent(value));
  }

  /**
   * Emits the start of a BSON JavaScript Code with Scope event.
   *
   * @param code JavaScript source string.
   */
  startCodeWithScope(code: string): void {
    this.#controller.enqueue(new StartCodeWithScopeEvent(code));
  }

  endCodeWithScope(): void {
    this.#controller.enqueue(new EndCodeWithScopeEvent());
  }

  /**
   * Emits a 32-bit signed integer value event.
   *
   * @param value 32-bit signed integer value.
   */
  valueInt32(value: number): void {
    this.#controller.enqueue(new ValueInt32Event(value));
  }

  /**
   * Emits a BSON internal Timestamp value event.
   *
   * @param t Unsigned 32-bit Unix timestamp in seconds.
   * @param i Unsigned 32-bit incrementing ordinal.
   */
  valueTimestamp(t: number, i: number): void {
    this.#controller.enqueue(new ValueTimestampEvent(t, i));
  }

  /**
   * Emits a 64-bit signed integer value event.
   *
   * @param value 64-bit signed integer value.
   */
  valueInt64(value: bigint): void {
    this.#controller.enqueue(new ValueInt64Event(value));
  }

  /**
   * Emits a 16-byte BSON Decimal128 value event.
   *
   * @param value 16-byte little-endian IEEE 754-2008 Decimal128 buffer.
   */
  valueDecimal128(value: Uint8Array): void {
    this.#controller.enqueue(new ValueDecimal128Event(value));
  }

  valueMinKey(): void {
    this.#controller.enqueue(new ValueMinKeyEvent());
  }

  valueMaxKey(): void {
    this.#controller.enqueue(new ValueMaxKeyEvent());
  }

  close(): void {
    if (this.#closed) return;
    this.#closed = true;
    this.#controller.close();
  }

  [Symbol.dispose](): void {
    this.close();
  }
}
