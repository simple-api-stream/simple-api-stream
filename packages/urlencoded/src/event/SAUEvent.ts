import { SAEvent } from "@simple-api-stream/core";
import type { SAUEventInterface } from "../event-interface/index.js";

/**
 * Base class for SAU (Simple API for URL-encoded) event objects.
 */
export class SAUEvent<T extends SAUEventInterface["name"]> extends SAEvent<T> {}
