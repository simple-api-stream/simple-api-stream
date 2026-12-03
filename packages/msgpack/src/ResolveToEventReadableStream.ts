import {
  EndArrayEvent,
  EndDocumentEvent,
  EndMapEvent,
  StartArrayEvent,
  StartDocumentEvent,
  StartMapEvent,
  ValueBooleanEvent,
  ValueBytesEvent,
  ValueExtEvent,
  ValueFloatEvent,
  ValueIntegerEvent,
  ValueNullEvent,
  ValueStringEvent,
} from "./event/index.js";
import type { FloatPrecision, SAMPEventInterface } from "./event-interface/index.js";
import type { SAMPResolver } from "./interface/index.js";

/**
 * A `ReadableStream` that allows programmatic emission of SAMP events via `SAMPResolver` methods.
 */
export class ResolveToEventReadableStream extends ReadableStream<SAMPEventInterface> implements SAMPResolver {
  #controller: ReadableStreamDefaultController<SAMPEventInterface>;
  #closed = false;

  /**
   * @param resolver Optional callback invoked with this resolver; the stream closes automatically when it completes.
   */
  constructor(resolver?: (resolve: SAMPResolver) => void | Promise<void>) {
    let controller_!: ReadableStreamDefaultController<SAMPEventInterface>;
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
   */
  startArray(length?: number): void {
    this.#controller.enqueue(new StartArrayEvent(length));
  }

  endArray(): void {
    this.#controller.enqueue(new EndArrayEvent());
  }

  /**
   * @param length Optional definite number of key-value pairs in the map.
   */
  startMap(length?: number): void {
    this.#controller.enqueue(new StartMapEvent(length));
  }

  endMap(): void {
    this.#controller.enqueue(new EndMapEvent());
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
   * @param value Binary byte array value to emit.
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

  /**
   * @param extType MessagePack extension type code (`-128..127`).
   * @param value Raw extension payload bytes.
   */
  valueExt(extType: number, value: Uint8Array): void {
    this.#controller.enqueue(new ValueExtEvent(extType, value));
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
