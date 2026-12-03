import {
  EndArrayEvent,
  EndDocumentEvent,
  EndMapEvent,
  StartArrayEvent,
  StartDocumentEvent,
  StartMapEvent,
  TagEvent,
  ValueBooleanEvent,
  ValueBytesEvent,
  ValueFloatEvent,
  ValueIntegerEvent,
  ValueNullEvent,
  ValueSimpleEvent,
  ValueStringEvent,
  ValueUndefinedEvent,
} from "./event/index.js";
import type { FloatPrecision, SACBEventInterface } from "./event-interface/index.js";
import type { SACBResolver } from "./interface/index.js";

/**
 * A `ReadableStream` that allows programmatic emission of SACB events via `SACBResolver` methods.
 */
export class ResolveToEventReadableStream extends ReadableStream<SACBEventInterface> implements SACBResolver {
  #controller: ReadableStreamDefaultController<SACBEventInterface>;
  #closed = false;

  /**
   * @param resolver Optional callback invoked with this resolver; the stream closes automatically when it completes.
   */
  constructor(resolver?: (resolve: SACBResolver) => void | Promise<void>) {
    let controller_!: ReadableStreamDefaultController<SACBEventInterface>;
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
      Promise.resolve(resolver(this)).then(() => {
        this.close();
      }, (err) => {
        if (!this.#closed) {
          this.#closed = true;
          this.#controller.error(err);
        }
      });
    }
  }

  startDocument(): void {
    this.#controller.enqueue(new StartDocumentEvent());
  }

  endDocument(): void {
    this.#controller.enqueue(new EndDocumentEvent());
  }

  /**
   * @param length Optional definite number of elements in the array.
   * @param indefinite Whether to encode the array using indefinite-length encoding.
   */
  startArray(length?: number, indefinite?: boolean): void {
    this.#controller.enqueue(new StartArrayEvent(length, indefinite));
  }

  endArray(): void {
    this.#controller.enqueue(new EndArrayEvent());
  }

  /**
   * @param length Optional definite number of key-value pairs in the map.
   * @param indefinite Whether to encode the map using indefinite-length encoding.
   */
  startMap(length?: number, indefinite?: boolean): void {
    this.#controller.enqueue(new StartMapEvent(length, indefinite));
  }

  endMap(): void {
    this.#controller.enqueue(new EndMapEvent());
  }

  /**
   * @param tag CBOR semantic tag number.
   */
  tag(tag: number | bigint): void {
    this.#controller.enqueue(new TagEvent(tag));
  }

  /**
   * @param value Integer value to emit.
   */
  valueInteger(value: number | bigint): void {
    this.#controller.enqueue(new ValueIntegerEvent(value));
  }

  /**
   * @param value Floating-point value to emit.
   * @param precision Optional IEEE 754 floating-point encoding precision.
   */
  valueFloat(value: number, precision?: FloatPrecision): void {
    this.#controller.enqueue(new ValueFloatEvent(value, precision));
  }

  /**
   * @param value UTF-8 string value to emit.
   */
  valueString(value: string): void {
    this.#controller.enqueue(new ValueStringEvent(value));
  }

  /**
   * @param value Byte string value to emit.
   */
  valueBytes(value: Uint8Array): void {
    this.#controller.enqueue(new ValueBytesEvent(value));
  }

  /**
   * @param value Boolean value to emit.
   */
  valueBoolean(value: boolean): void {
    this.#controller.enqueue(new ValueBooleanEvent(value));
  }

  valueNull(): void {
    this.#controller.enqueue(new ValueNullEvent());
  }

  valueUndefined(): void {
    this.#controller.enqueue(new ValueUndefinedEvent());
  }

  /**
   * @param value CBOR simple value code to emit.
   */
  valueSimple(value: number): void {
    this.#controller.enqueue(new ValueSimpleEvent(value));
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
