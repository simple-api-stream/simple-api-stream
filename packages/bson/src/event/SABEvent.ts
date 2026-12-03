import { SAEvent } from "@simple-api-stream/core";
import type { SABEventInterface } from "../event-interface/index.js";

/**
 * Base event class for all SAB (Simple API for BSON) events.
 */
export class SABEvent<T extends SABEventInterface["name"]> extends SAEvent<T> {}
