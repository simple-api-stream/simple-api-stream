import { describe, expect, it } from "vitest";
import {
  CommentEvent,
  EndDocumentEvent,
  ErrorEvent,
  SA_COMMENT_EVENT_TYPE,
  SA_END_DOCUMENT_EVENT_TYPE,
  SA_ERROR_EVENT_TYPE,
  SA_START_DOCUMENT_EVENT_TYPE,
  SAEvent,
  StartDocumentEvent,
} from "./index.js";

describe("@simple-api-stream/core legacy event classes", () => {
  it("constructs base event classes with expected fields", () => {
    expect(new SAEvent("custom")).toEqual({ name: "custom" });
    expect(new StartDocumentEvent("json")).toEqual({ name: SA_START_DOCUMENT_EVENT_TYPE, kind: "json" });
    expect(new EndDocumentEvent()).toEqual({ name: SA_END_DOCUMENT_EVENT_TYPE });
    const cause = new Error("boom");
    expect(new ErrorEvent(cause)).toEqual({ name: SA_ERROR_EVENT_TYPE, error: cause });
    expect(new CommentEvent("note")).toEqual({ name: SA_COMMENT_EVENT_TYPE, comment: "note" });
  });
});
