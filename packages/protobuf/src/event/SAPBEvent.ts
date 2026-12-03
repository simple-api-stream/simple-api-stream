import { SAEvent } from "@simple-api-stream/core";
import type { SAPBEventInterface } from "../event-interface/index.js";

/**
 * Base event class for all SAPB (Simple API for Protobuf Wire Format) events.
 */
export class SAPBEvent<T extends SAPBEventInterface["name"]> extends SAEvent<T> {}
