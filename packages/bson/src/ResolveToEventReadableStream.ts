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

  key(value: string): void {
    this.#controller.enqueue(new KeyEvent(value));
  }

  valueDouble(value: number): void {
    this.#controller.enqueue(new ValueDoubleEvent(value));
  }

  valueString(value: string): void {
    this.#controller.enqueue(new ValueStringEvent(value));
  }

  valueBinary(value: Uint8Array, subtype = 0): void {
    this.#controller.enqueue(new ValueBinaryEvent(value, subtype));
  }

  valueUndefined(): void {
    this.#controller.enqueue(new ValueUndefinedEvent());
  }

  valueObjectId(value: Uint8Array): void {
    this.#controller.enqueue(new ValueObjectIdEvent(value));
  }

  valueBoolean(value: boolean): void {
    this.#controller.enqueue(new ValueBooleanEvent(value));
  }

  valueDateTime(value: bigint): void {
    this.#controller.enqueue(new ValueDateTimeEvent(value));
  }

  valueNull(): void {
    this.#controller.enqueue(new ValueNullEvent());
  }

  valueRegExp(pattern: string, options = ""): void {
    this.#controller.enqueue(new ValueRegExpEvent(pattern, options));
  }

  valueDBPointer(namespace: string, oid: Uint8Array): void {
    this.#controller.enqueue(new ValueDBPointerEvent(namespace, oid));
  }

  valueJavaScript(code: string): void {
    this.#controller.enqueue(new ValueJavaScriptEvent(code));
  }

  valueSymbol(value: string): void {
    this.#controller.enqueue(new ValueSymbolEvent(value));
  }

  startCodeWithScope(code: string): void {
    this.#controller.enqueue(new StartCodeWithScopeEvent(code));
  }

  endCodeWithScope(): void {
    this.#controller.enqueue(new EndCodeWithScopeEvent());
  }

  valueInt32(value: number): void {
    this.#controller.enqueue(new ValueInt32Event(value));
  }

  valueTimestamp(t: number, i: number): void {
    this.#controller.enqueue(new ValueTimestampEvent(t, i));
  }

  valueInt64(value: bigint): void {
    this.#controller.enqueue(new ValueInt64Event(value));
  }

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
