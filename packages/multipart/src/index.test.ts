import { describe, expect, it } from "vitest";
import { ResponseStreamError } from "@simple-api-stream/core";
import * as json from "@simple-api-stream/json";
import {
  EndDocumentEvent as EndDocumentEventClass,
  PartBodyEvent as PartBodyEventClass,
  PartResponseEvent as PartResponseEventClass,
  StartDocumentEvent as StartDocumentEventClass,
} from "./event/index.js";
import {
  BinaryToEventTransformStream,
  BinaryToEventWritableStream,
  EventToBinaryTransformStream,
  EventToResponseTransformStream,
  MULTIPART_DOCUMENT_KIND,
  ResolveToEventReadableStream,
  ResponseToEventTransformStream,
  extractBoundary,
  parseContentDisposition,
  parseResponse,
} from "./index.js";

const encoder = new TextEncoder();

function streamFromBytes(bytes: Uint8Array, chunkSize = bytes.length): ReadableStream<Uint8Array<ArrayBuffer>> {
  let offset = 0;
  return new ReadableStream<Uint8Array<ArrayBuffer>>({
    pull(controller) {
      if (offset >= bytes.length) {
        controller.close();
        return;
      }
      const end = Math.min(offset + chunkSize, bytes.length);
      const slice = new Uint8Array(new ArrayBuffer(end - offset));
      slice.set(bytes.subarray(offset, end));
      offset = end;
      controller.enqueue(slice);
    },
  });
}

async function readAllBytes(stream: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  let total = 0;
  for await (const chunk of stream) {
    chunks.push(chunk);
    total += chunk.length;
  }
  const out = new Uint8Array(total);
  let pos = 0;
  for (const chunk of chunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  return out;
}

describe("@simple-api-stream/multipart utilities", () => {
  it("extracts quoted and unquoted boundaries from Content-Type", () => {
    expect(extractBoundary("multipart/form-data; boundary=abc123")).toBe("abc123");
    expect(extractBoundary("multipart/mixed; charset=utf-8; BOUNDARY=\"----WebKitFormBoundaryXYZ\"")).toBe("----WebKitFormBoundaryXYZ");
    expect(extractBoundary("application/json")).toBeUndefined();
    expect(extractBoundary("multipart/form-data; boundary=")).toBeUndefined();
    expect(extractBoundary(null)).toBeUndefined();
  });

  it("parses Content-Disposition including escaped quotes and RFC 5987 filename*", () => {
    expect(parseContentDisposition("form-data; name=\"field1\"")).toEqual({
      type: "form-data",
      name: "field1",
    });

    expect(parseContentDisposition("form-data; name=\"file\"; filename=\"a\\\"b.txt\"")).toEqual({
      type: "form-data",
      name: "file",
      filename: "a\"b.txt",
    });

    expect(
      parseContentDisposition(
        "form-data; name=\"doc\"; filename=\"fallback.txt\"; filename*=UTF-8''%E6%97%A5%E6%9C%AC%E8%AA%9E.txt",
      ),
    ).toEqual({
      type: "form-data",
      name: "doc",
      filename: "日本語.txt",
    });

    expect(parseContentDisposition(null)).toBeUndefined();
    expect(parseContentDisposition("   ")).toBeUndefined();
  });
});

describe("BinaryToEventTransformStream (Type 1)", () => {
  const samplePayload = [
    "This is a preamble that should be ignored.",
    "--BOUND",
    "Content-Disposition: form-data; name=\"greeting\"",
    "Content-Type: text/plain; charset=utf-8",
    "",
    "Hello, World!",
    "--BOUND",
    "Content-Disposition: form-data; name=\"note\"",
    "",
    "Line 1",
    "--BOUND-not-a-boundary",
    "Line 2",
    "--BOUND--",
    "This is an epilogue that should be ignored.",
  ].join("\r\n");

  it("parses headers and streaming bodies into Type 1 events", async () => {
    const events = streamFromBytes(encoder.encode(samplePayload))
      .pipeThrough(new BinaryToEventTransformStream({ boundary: "BOUND" }));

    const log: unknown[] = [];
    for await (await using event of events) {
      if (event.name === "startDocument") {
        log.push({ name: event.name, kind: event.kind });
      }
      else if (event.name === "partHeader") {
        log.push({ name: event.name, key: event.key, value: event.value });
      }
      else if (event.name === "partBody") {
        const text = await new Response(event.body).text();
        log.push({ name: event.name, text });
      }
      else {
        log.push({ name: event.name });
      }
    }

    expect(log).toEqual([
      { name: "startDocument", kind: MULTIPART_DOCUMENT_KIND },
      { name: "startPart" },
      { name: "partHeader", key: "Content-Disposition", value: "form-data; name=\"greeting\"" },
      { name: "partHeader", key: "Content-Type", value: "text/plain; charset=utf-8" },
      { name: "partBody", text: "Hello, World!" },
      { name: "endPart" },
      { name: "startPart" },
      { name: "partHeader", key: "Content-Disposition", value: "form-data; name=\"note\"" },
      { name: "partBody", text: "Line 1\r\n--BOUND-not-a-boundary\r\nLine 2" },
      { name: "endPart" },
      { name: "endDocument" },
    ]);
  });

  it("handles 1-byte chunks across every boundary and header split", async () => {
    const events = streamFromBytes(encoder.encode(samplePayload), 1)
      .pipeThrough(new BinaryToEventTransformStream({ boundary: "BOUND", skipDocument: true }));

    const bodies: string[] = [];
    for await (await using event of events) {
      if (event.name === "partBody") {
        bodies.push(await new Response(event.body).text());
      }
    }

    expect(bodies).toEqual([
      "Hello, World!",
      "Line 1\r\n--BOUND-not-a-boundary\r\nLine 2",
    ]);
  });

  it("preserves arbitrary binary data (0x00..0xff) without corruption", async () => {
    const binaryPayload = new Uint8Array(256);
    for (let i = 0; i < 256; i++) binaryPayload[i] = i;

    const head = encoder.encode("--BIN\r\nContent-Type: application/octet-stream\r\n\r\n");
    const tail = encoder.encode("\r\n--BIN--\r\n");
    const full = new Uint8Array(head.length + binaryPayload.length + tail.length);
    full.set(head, 0);
    full.set(binaryPayload, head.length);
    full.set(tail, head.length + binaryPayload.length);

    const events = streamFromBytes(full, 7)
      .pipeThrough(new BinaryToEventTransformStream({ boundary: "BIN" }));

    let received: Uint8Array | undefined;
    for await (await using event of events) {
      if (event.name === "partBody") {
        received = await readAllBytes(event.body);
      }
    }

    expect(received).toEqual(binaryPayload);
  });

  it("handles empty multipart, empty part bodies, headerless parts, LF endings, and folded headers", async () => {
    // 0 parts
    const emptyEvents = streamFromBytes(encoder.encode("--E--\r\n"))
      .pipeThrough(new BinaryToEventTransformStream({ boundary: "E" }));
    const emptyNames: string[] = [];
    for await (await using event of emptyEvents) {
      emptyNames.push(event.name);
    }
    expect(emptyNames).toEqual(["startDocument", "endDocument"]);

    // LF endings + headerless part + empty body + folded header
    const lfPayload = [
      "--LF",
      "",
      "no headers body",
      "--LF",
      "X-Folded: first",
      "  second",
      "",
      "",
      "--LF--",
    ].join("\n");

    const events = streamFromBytes(encoder.encode(lfPayload), 3)
      .pipeThrough(new BinaryToEventTransformStream({ boundary: "LF", skipDocument: true }));

    const headers: Array<[string, string]> = [];
    const bodies: string[] = [];
    for await (await using event of events) {
      if (event.name === "partHeader") headers.push([event.key, event.value]);
      if (event.name === "partBody") bodies.push(await new Response(event.body).text());
    }

    expect(headers).toEqual([["X-Folded", "first second"]]);
    expect(bodies).toEqual(["no headers body", ""]);
  });

  it("drains skipped parts cleanly with await using and without await using", async () => {
    // With await using
    const events1 = streamFromBytes(encoder.encode(samplePayload), 5)
      .pipeThrough(new BinaryToEventTransformStream({ boundary: "BOUND", skipDocument: true }));
    let partIndex = 0;
    const kept1: string[] = [];
    for await (await using event of events1) {
      if (event.name !== "partBody") continue;
      partIndex++;
      if (partIndex === 1) continue; // skip first part body
      kept1.push(await new Response(event.body).text());
    }
    expect(kept1).toEqual(["Line 1\r\n--BOUND-not-a-boundary\r\nLine 2"]);

    // Without await using (auto-drain safety net)
    const events2 = streamFromBytes(encoder.encode(samplePayload), 5)
      .pipeThrough(new BinaryToEventTransformStream({ boundary: "BOUND", skipDocument: true }));
    let partIndex2 = 0;
    const kept2: string[] = [];
    for await (const event of events2) {
      if (event.name !== "partBody") continue;
      partIndex2++;
      if (partIndex2 === 1) continue;
      kept2.push(await new Response(event.body).text());
    }
    expect(kept2).toEqual(["Line 1\r\n--BOUND-not-a-boundary\r\nLine 2"]);
  });

  it("applies real pull-driven backpressure while reading a part body", async () => {
    const totalBodyChunks = 20;
    const chunkPayload = "x".repeat(1024);
    let pulledCount = 0;

    const source = new ReadableStream<Uint8Array<ArrayBuffer>>({
      pull(controller) {
        if (pulledCount === 0) {
          controller.enqueue(encoder.encode("--BP\r\nContent-Type: text/plain\r\n\r\n"));
        }
        else if (pulledCount <= totalBodyChunks) {
          controller.enqueue(encoder.encode(chunkPayload));
        }
        else if (pulledCount === totalBodyChunks + 1) {
          controller.enqueue(encoder.encode("\r\n--BP--\r\n"));
        }
        else {
          controller.close();
          return;
        }
        pulledCount++;
      },
    });

    const events = source.pipeThrough(new BinaryToEventTransformStream({ boundary: "BP", skipDocument: true }));

    for await (await using event of events) {
      if (event.name !== "partBody") continue;
      // Upstream should NOT have been drained all the way to the end yet
      expect(pulledCount).toBeLessThan(totalBodyChunks);

      const reader = event.body.getReader();
      const first = await reader.read();
      expect(first.done).toBe(false);
      // Still should not have pulled all chunks
      expect(pulledCount).toBeLessThan(totalBodyChunks);

      // Drain remaining chunks
      while (!(await reader.read()).done) {
        // consume
      }
      reader.releaseLock();
    }

    expect(pulledCount).toBeGreaterThanOrEqual(totalBodyChunks + 1);
  });

  it("throws on invalid boundary or truncated streams", async () => {
    expect(() => new BinaryToEventTransformStream({ boundary: "" })).toThrow();

    // Missing opening boundary
    await expect(async () => {
      const s = streamFromBytes(encoder.encode("no boundary here"))
        .pipeThrough(new BinaryToEventTransformStream({ boundary: "X" }));
      for await (await using _event of s) {
        // drain
      }
    }).rejects.toThrow(/opening boundary/);

    // Missing closing boundary
    await expect(async () => {
      const s = streamFromBytes(encoder.encode("--X\r\nContent-Type: text/plain\r\n\r\nhello"))
        .pipeThrough(new BinaryToEventTransformStream({ boundary: "X" }));
      for await (await using event of s) {
        if (event.name === "partBody") {
          await new Response(event.body).text();
        }
      }
    }).rejects.toThrow(/closing boundary/);

    // Header size limit
    await expect(async () => {
      const s = streamFromBytes(encoder.encode(`--X\r\nX-Big: ${"a".repeat(200)}\r\n\r\nhi\r\n--X--\r\n`))
        .pipeThrough(new BinaryToEventTransformStream({ boundary: "X", maxHeaderBytes: 50 }));
      for await (await using _event of s) {
        // drain
      }
    }).rejects.toThrow(/maximum size/);
  });
});

describe("EventToResponseTransformStream (Type 2) & parseResponse / parseRequest", () => {
  it("streams PartResponse events via BinaryToEvent -> EventToResponse with await using", async () => {
    const raw = [
      "--B",
      "Content-Disposition: form-data; name=\"skipMe\"",
      "",
      "ignored content " + "z".repeat(4096),
      "--B",
      "Content-Disposition: form-data; name=\"keepMe\"; filename=\"hello.txt\"",
      "Content-Type: text/plain",
      "",
      "kept content",
      "--B--",
    ].join("\r\n");

    const stream = streamFromBytes(encoder.encode(raw), 11)
      .pipeThrough(new BinaryToEventTransformStream({ boundary: "B" }))
      .pipeThrough(new EventToResponseTransformStream());

    const seen: unknown[] = [];
    for await (await using event of stream) {
      if (event.name !== "partResponse") {
        seen.push(event.name);
        continue;
      }
      if (event.fieldName !== "keepMe") continue;
      seen.push({
        name: event.name,
        fieldName: event.fieldName,
        filename: event.filename,
        contentType: event.contentType,
        text: await event.response.text(),
      });
    }

    expect(seen).toEqual([
      "startDocument",
      {
        name: "partResponse",
        fieldName: "keepMe",
        filename: "hello.txt",
        contentType: "text/plain",
        text: "kept content",
      },
      "endDocument",
    ]);
  });

  it("parses native Fetch FormData via parseResponse and parseRequest, composing with @simple-api-stream/json", async () => {
    const formData = new FormData();
    formData.append("title", "Report");
    formData.append(
      "payload",
      new Blob([JSON.stringify({ ok: true, items: [1, 2, 3] })], { type: "application/json" }),
      "data.json",
    );

    const res = new Response(formData);
    const parsedFromRes: Record<string, unknown> = {};
    for await (await using part of parseResponse(res)) {
      if (part.fieldName === "payload") {
        const objects: unknown[] = [];
        for await (const obj of json.parseResponse(part.response)) {
          objects.push(obj);
        }
        parsedFromRes[part.fieldName] = { filename: part.filename, objects };
      }
      else if (part.fieldName) {
        parsedFromRes[part.fieldName] = await part.response.text();
      }
    }

    expect(parsedFromRes).toEqual({
      title: "Report",
      payload: {
        filename: "data.json",
        objects: [{ ok: true, items: [1, 2, 3] }],
      },
    });

    // Also test parseResponse with a real Request
    const req = new Request("https://example.com/upload", {
      method: "POST",
      body: formData,
    });
    const fields: string[] = [];
    for await (await using part of parseResponse(req)) {
      if (part.fieldName) fields.push(part.fieldName);
    }
    expect(fields).toEqual(["title", "payload"]);
  });

  it("supports nested multipart recursively via parseResponse(part.response)", async () => {
    const inner = [
      "--INNER",
      "Content-Type: text/plain",
      "",
      "plain body",
      "--INNER",
      "Content-Type: text/html",
      "",
      "<p>html body</p>",
      "--INNER--",
    ].join("\r\n");

    const outer = [
      "--OUTER",
      "Content-Type: multipart/alternative; boundary=INNER",
      "",
      inner,
      "--OUTER--",
    ].join("\r\n");

    const outerRes = new Response(outer, {
      headers: { "Content-Type": "multipart/mixed; boundary=OUTER" },
    });

    const leafParts: Array<{ contentType?: string, text: string }> = [];
    for await (await using outerPart of parseResponse(outerRes)) {
      for await (await using innerPart of parseResponse(outerPart.response)) {
        leafParts.push({
          contentType: innerPart.contentType,
          text: await innerPart.response.text(),
        });
      }
    }

    expect(leafParts).toEqual([
      { contentType: "text/plain", text: "plain body" },
      { contentType: "text/html", text: "<p>html body</p>" },
    ]);
  });

  it("throws ResponseStreamError on invalid Response or Request", () => {
    expect(() => parseResponse(new Response("{}", { headers: { "Content-Type": "application/json" } })))
      .toThrow(ResponseStreamError);
    expect(() => parseResponse(new Response("", { headers: { "Content-Type": "multipart/form-data" } })))
      .toThrow(ResponseStreamError);
    expect(() => parseResponse(new Response(null, { status: 204, headers: { "Content-Type": "multipart/form-data; boundary=a" } })))
      .toThrow(ResponseStreamError);
    expect(() => parseResponse(new Request("https://example.com", { method: "POST", headers: { "Content-Type": "text/plain" }, body: "hi" })))
      .toThrow(ResponseStreamError);
    expect(() => parseResponse(new Request("https://example.com", { method: "GET", headers: { "Content-Type": "multipart/form-data; boundary=a" } })))
      .toThrow(ResponseStreamError);
  });
});

describe("EventToBinaryTransformStream (Serializer)", () => {
  it("round-trips Type 1 events through EventToBinaryTransformStream", async () => {
    const original = [
      "--ORIG",
      "Content-Disposition: form-data; name=\"a\"",
      "",
      "alpha",
      "--ORIG",
      "Content-Disposition: form-data; name=\"b\"",
      "Content-Type: text/plain",
      "",
      "beta",
      "--ORIG--",
      "",
    ].join("\r\n");

    const serializer = new EventToBinaryTransformStream();
    expect(serializer.boundary.length).toBeGreaterThan(0);
    expect(serializer.getContentType()).toBe(`multipart/form-data; boundary=${serializer.boundary}`);

    const reencoded = streamFromBytes(encoder.encode(original), 7)
      .pipeThrough(new BinaryToEventTransformStream({ boundary: "ORIG" }))
      .pipeThrough(serializer);

    const res = new Response(reencoded, {
      headers: { "Content-Type": serializer.getContentType() },
    });

    const out: Record<string, string> = {};
    for await (await using part of parseResponse(res)) {
      if (part.fieldName) {
        out[part.fieldName] = await part.response.text();
      }
    }

    expect(out).toEqual({ a: "alpha", b: "beta" });
  });

  it("round-trips Type 2 PartResponse events through EventToBinaryTransformStream", async () => {
    const formData = new FormData();
    formData.append("x", "123");
    formData.append("y", "456");

    const serializer = new EventToBinaryTransformStream({ boundary: "NEWBOUND" });
    const reencoded = parseResponse(new Response(formData))
      .pipeThrough(serializer);

    const res = new Response(reencoded, {
      headers: { "Content-Type": serializer.getContentType("mixed") },
    });

    const out: Record<string, string> = {};
    for await (await using part of parseResponse(res)) {
      if (part.fieldName) {
        out[part.fieldName] = await part.response.text();
      }
    }

    expect(out).toEqual({ x: "123", y: "456" });
  });

  it("converts Type 2 events and plain Fetch Response streams back to Type 1 via ResponseToEventTransformStream", async () => {
    // Plain Response stream -> Type 1 events -> Binary -> parseResponse
    const responses = [
      new Response("hello", {
        headers: {
          "Content-Disposition": "form-data; name=\"a\"",
          "Content-Type": "text/plain",
        },
      }),
      new Response(JSON.stringify({ n: 42 }), {
        headers: {
          "Content-Disposition": "form-data; name=\"b\"; filename=\"b.json\"",
          "Content-Type": "application/json",
        },
      }),
      new Response(null, {
        status: 204,
        headers: {
          "Content-Disposition": "form-data; name=\"empty\"",
        },
      }),
    ];

    const source = new ReadableStream<Response>({
      start(controller) {
        for (const r of responses) controller.enqueue(r);
        controller.close();
      },
    });

    const serializer = new EventToBinaryTransformStream({ boundary: "R2E" });
    const encoded = source
      .pipeThrough(new ResponseToEventTransformStream())
      .pipeThrough(serializer);

    const parsed: Record<string, { filename?: string, text: string }> = {};
    for await (await using part of parseResponse(new Response(encoded, {
      headers: { "Content-Type": serializer.getContentType() },
    }))) {
      if (part.fieldName) {
        parsed[part.fieldName] = {
          ...(part.filename !== undefined ? { filename: part.filename } : {}),
          text: await part.response.text(),
        };
      }
    }

    expect(parsed).toEqual({
      a: { text: "hello" },
      b: { filename: "b.json", text: "{\"n\":42}" },
      empty: { text: "" },
    });

    // Type 1 -> Type 2 -> Type 1 round-trip
    const formData = new FormData();
    formData.append("k", "v");
    const type1Again = parseResponse(new Response(formData))
      .pipeThrough(new ResponseToEventTransformStream());

    const names: string[] = [];
    let bodyText = "";
    for await (await using event of type1Again) {
      names.push(event.name);
      if (event.name === "partBody") {
        bodyText = await new Response(event.body).text();
      }
    }

    expect(names[0]).toBe("startDocument");
    expect(names[1]).toBe("startPart");
    expect(names).toContain("partHeader");
    expect(names).toContain("partBody");
    expect(names[names.length - 2]).toBe("endPart");
    expect(names[names.length - 1]).toBe("endDocument");
    expect(bodyText).toBe("v");
  });
});

describe("ResolveToEventReadableStream", () => {
  it("builds multipart streams imperatively via callback and pipes to EventToBinaryTransformStream", async () => {
    const serializer = new EventToBinaryTransformStream({ boundary: "BUILD" });
    const stream = new ResolveToEventReadableStream((r) => {
      r.startDocument();
      r.startPart();
      r.partHeader("Content-Disposition", "form-data; name=\"text\"");
      r.partBody("hello");
      r.endPart();

      r.startPart();
      r.partHeader("Content-Disposition", "form-data; name=\"bytes\"");
      r.partBody(new Uint8Array([1, 2, 3]));
      r.endPart();

      r.startPart();
      r.partHeader("Content-Disposition", "form-data; name=\"blob\"");
      r.partBody(new Blob(["from-blob"]));
      r.endPart();

      r.partResponse(new Response("from-response", {
        headers: {
          "Content-Disposition": "form-data; name=\"resp\"; filename=\"r.txt\"",
          "Content-Type": "text/plain",
        },
      }));
      r.endDocument();
    }).pipeThrough(serializer);

    const parsed: Record<string, unknown> = {};
    for await (await using part of parseResponse(new Response(stream, {
      headers: { "Content-Type": serializer.getContentType() },
    }))) {
      if (part.fieldName === "bytes") {
        parsed[part.fieldName] = Array.from(await readAllBytes(part.response.body!));
      }
      else if (part.fieldName === "resp") {
        parsed[part.fieldName] = { filename: part.filename, text: await part.response.text() };
      }
      else if (part.fieldName) {
        parsed[part.fieldName] = await part.response.text();
      }
    }

    expect(parsed).toEqual({
      text: "hello",
      bytes: [1, 2, 3],
      blob: "from-blob",
      resp: { filename: "r.txt", text: "from-response" },
    });
  });

  it("supports synchronous `using` disposal and propagates callback errors", async () => {
    const serializer = new EventToBinaryTransformStream({ boundary: "USING" });
    let output!: ReadableStream<Uint8Array<ArrayBuffer>>;
    {
      using builder = new ResolveToEventReadableStream();
      output = builder.pipeThrough(serializer);
      builder.startDocument();
      builder.startPart();
      builder.partHeader("Content-Disposition", "form-data; name=\"k\"");
      builder.partBody("v");
      builder.endPart();
      builder.endDocument();
    }

    const out: Record<string, string> = {};
    for await (await using part of parseResponse(new Response(output, {
      headers: { "Content-Type": serializer.getContentType() },
    }))) {
      if (part.fieldName) out[part.fieldName] = await part.response.text();
    }
    expect(out).toEqual({ k: "v" });

    // Callback error propagation
    const errStream = new ResolveToEventReadableStream(() => {
      throw new Error("boom");
    });
    await expect(async () => {
      for await (await using _event of errStream) {
        // drain
      }
    }).rejects.toThrow("boom");
  });
});

describe("edge cases and full branch coverage", () => {
  it("covers utils edge cases (RFC 5987, Content-Disposition parameters)", () => {
    expect(parseContentDisposition("inline")).toEqual({ type: "inline" });
    expect(parseContentDisposition("form-data; ; name=plain; extra=1; bare")).toEqual({
      type: "form-data",
      name: "plain",
    });
    expect(parseContentDisposition("form-data; filename*=noquotes")).toEqual({
      type: "form-data",
      filename: "noquotes",
    });
    expect(parseContentDisposition("form-data; filename*=utf-8'onlyonequote")).toEqual({
      type: "form-data",
      filename: "utf-8'onlyonequote",
    });
    expect(parseContentDisposition("form-data; filename*=''%ZZhello")).toEqual({
      type: "form-data",
      filename: "%ZZhello",
    });
    expect(parseContentDisposition("form-data; filename*=unknown-charset-xyz''abc")).toEqual({
      type: "form-data",
      filename: "abc",
    });
  });

  it("covers default Event disposal for PartBodyEventClass and PartResponseEventClass", async () => {
    const body1 = streamFromBytes(encoder.encode("abc"));
    const ev1 = new PartBodyEventClass(body1);
    await ev1[Symbol.asyncDispose]();

    const body2 = streamFromBytes(encoder.encode("abc"));
    const reader2 = body2.getReader();
    const ev2 = new PartBodyEventClass(body2);
    await ev2[Symbol.asyncDispose](); // locked -> no-op
    await reader2.cancel();

    const r1 = new Response("abc");
    const pr1 = new PartResponseEventClass({ response: r1, headers: r1.headers });
    await pr1[Symbol.asyncDispose]();

    const r2 = new Response(null, { status: 204 });
    const pr2 = new PartResponseEventClass({ response: r2, headers: r2.headers });
    await pr2[Symbol.asyncDispose]();

    const r3 = new Response("abc");
    const reader3 = r3.body!.getReader();
    const pr3 = new PartResponseEventClass({ response: r3, headers: r3.headers });
    await pr3[Symbol.asyncDispose](); // locked -> no-op
    await reader3.cancel();
  });

  it("covers BinaryToEventTransformStream edge cases (empty chunks, preamble false matches, mixed EOLs, cancel, concurrent drain)", async () => {
    // Empty chunk + preamble with false boundaries + LF before initial boundary + CRLF headerless + mixed EOLs + invalid headers + direct empty body
    const parts = [
      encoder.encode("preamble --B-fake\r\n--B\rX\n--B  \r\n\r\nbody1\r\n--B\r\n"),
      new Uint8Array(0),
      encoder.encode("X-A: 1\r\n\nbody2\r\n--B\nX-B: 2\n\r\nbody3\r\n--B\r\nNoColon\r\n: emptykey\r\n\r\n--B--"),
    ];
    let i = 0;
    const src = new ReadableStream<Uint8Array<ArrayBuffer>>({
      pull(c) {
        if (i < parts.length) c.enqueue(parts[i++]);
        else c.close();
      },
    });

    const bodies: string[] = [];
    const headers: Array<[string, string]> = [];
    for await (await using ev of src.pipeThrough(new BinaryToEventTransformStream({ boundary: "B", skipDocument: true }))) {
      if (ev.name === "partHeader") headers.push([ev.key, ev.value]);
      if (ev.name === "partBody") bodies.push(await new Response(ev.body).text());
    }
    expect(headers).toEqual([["X-A", "1"], ["X-B", "2"]]);
    expect(bodies).toEqual(["body1", "body2", "body3", ""]);

    // Trailing boundary with CR at EOF (not-boundary -> missing opening boundary)
    await expect(async () => {
      const s = streamFromBytes(encoder.encode("--B\r"))
        .pipeThrough(new BinaryToEventTransformStream({ boundary: "B" }));
      for await (await using _ev of s) {
        // drain
      }
    }).rejects.toThrow(/opening boundary/);

    // Trailing boundary with spaces at EOF
    await expect(async () => {
      const s = streamFromBytes(encoder.encode("--B   "))
        .pipeThrough(new BinaryToEventTransformStream({ boundary: "B" }));
      for await (await using _ev of s) {
        // drain
      }
    }).rejects.toThrow(/opening boundary/);

    // Truncated inside part headers
    await expect(async () => {
      const s = streamFromBytes(encoder.encode("--B\r\nX-Test: incomplete"))
        .pipeThrough(new BinaryToEventTransformStream({ boundary: "B" }));
      for await (await using _ev of s) {
        // drain
      }
    }).rejects.toThrow(/part headers/);

    // Header size exceeded before delimiter arrives (chunked)
    await expect(async () => {
      const s = streamFromBytes(encoder.encode(`--B\r\nX-Big: ${"a".repeat(100)}`), 20)
        .pipeThrough(new BinaryToEventTransformStream({ boundary: "B", maxHeaderBytes: 40 }));
      for await (await using _ev of s) {
        // drain
      }
    }).rejects.toThrow(/maximum size/);

    // Body cancel + concurrent drainActiveBody + outer cancel
    const twoParts = "--B\r\n\r\nfirst-body\r\n--B\r\n\r\nsecond-body\r\n--B--";
    const s1 = streamFromBytes(encoder.encode(twoParts), 4)
      .pipeThrough(new BinaryToEventTransformStream({ boundary: "B", skipDocument: true }));
    const reader = s1.getReader();
    await reader.read(); // startPart
    const pb1 = await reader.read(); // partBody
    expect(pb1.value?.name).toBe("partBody");
    if (pb1.value?.name === "partBody") {
      // Cancel body stream AND invoke dispose concurrently
      await Promise.all([pb1.value.body.cancel(), pb1.value[Symbol.asyncDispose]()]);
    }
    await reader.cancel("stop-early");
  });

  it("covers EventToBinaryTransformStream edge cases", async () => {
    expect(() => new EventToBinaryTransformStream({ boundary: "" })).toThrow();

    const serializer = new EventToBinaryTransformStream({ boundary: "S" });
    const src = new ReadableStream({
      start(c) {
        c.enqueue(new StartDocumentEventClass());
        c.enqueue(new PartBodyEventClass(new ReadableStream({
          start(bc) {
            bc.enqueue(new Uint8Array(0));
            bc.enqueue(encoder.encode("ok"));
            bc.close();
          },
        })));
        c.enqueue(new PartResponseEventClass({
          response: new Response(null, { status: 204 }),
          headers: new Headers({ "X-Empty": "1" }),
        }));
        c.enqueue(new EndDocumentEventClass());
        c.enqueue(new EndDocumentEventClass()); // duplicate endDocument ignored
        c.close();
      },
    });
    const bytes = await readAllBytes(src.pipeThrough(serializer));
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain("ok");
    expect(text).toContain("x-empty: 1");
    expect(text.match(/--S--/g)?.length).toBe(1);
  });

  it("covers EventToResponseTransformStream abort, cancel, skipDocument, and double dispose", async () => {
    // skipDocument: true with startDocument / endDocument + double dispose
    const raw = "--E2R\r\nContent-Disposition: form-data; name=\"a\"\r\n\r\nval\r\n--E2R--";
    const stream = streamFromBytes(encoder.encode(raw), 4)
      .pipeThrough(new BinaryToEventTransformStream({ boundary: "E2R" }))
      .pipeThrough(new EventToResponseTransformStream({ skipDocument: true }));
    for await (await using ev of stream) {
      expect(ev.name).toBe("partResponse");
      await ev[Symbol.asyncDispose]();
      await ev[Symbol.asyncDispose](); // idempotent
    }

    // Cancel while activePartDispose is set
    const raw2 = "--E2R\r\n\r\nfirst\r\n--E2R\r\n\r\nsecond\r\n--E2R--";
    const s2 = streamFromBytes(encoder.encode(raw2), 4)
      .pipeThrough(new BinaryToEventTransformStream({ boundary: "E2R", skipDocument: true }))
      .pipeThrough(new EventToResponseTransformStream({ skipDocument: true }));
    const r2 = s2.getReader();
    await r2.read(); // first PartResponse (not consumed)
    await r2.cancel("done");

    // Cancel when a pendingWrite is waiting (after microtask) AND write after cancel
    const e2rCancel = new EventToResponseTransformStream();
    const wCancel = e2rCancel.writable.getWriter();
    const writePromise = wCancel.write(new StartDocumentEventClass());
    await Promise.resolve(); // let sink.write set pendingWrite
    const cancelReader = e2rCancel.readable.getReader();
    await cancelReader.cancel("cancel-pending");
    await expect(writePromise).rejects.toBe("cancel-pending");

    const e2rCancelAfter = new EventToResponseTransformStream();
    await e2rCancelAfter.readable.cancel("already-cancelled");
    const wCancelAfter = e2rCancelAfter.writable.getWriter();
    await expect(wCancelAfter.write(new StartDocumentEventClass())).rejects.toThrow("Stream cancelled");

    // Abort writable while pull is waiting
    const e2rAbort = new EventToResponseTransformStream();
    const abortReader = e2rAbort.readable.getReader();
    const readPromise = abortReader.read();
    await e2rAbort.writable.abort(new Error("upstream-failed"));
    await expect(readPromise).rejects.toThrow("upstream-failed");
  });

  it("covers ResponseToEventTransformStream skipDocument, events, abort, cancel, and unconsumed parts", async () => {
    // skipDocument: true with duplicate StartDocument, plain Response (locked body), duplicate EndDocument, and flush without EndDocument
    const r2e = new ResponseToEventTransformStream({ skipDocument: true });
    const w = r2e.writable.getWriter();
    const lockedResp = new Response("locked");
    const lockReader = lockedResp.body!.getReader();
    const writeTask = (async () => {
      await w.write(new StartDocumentEventClass());
      await w.write(new StartDocumentEventClass()); // duplicate startDocument
      await w.write(new Response("hello"));
      await w.write(lockedResp);
      await w.write(new EndDocumentEventClass());
      await w.write(new EndDocumentEventClass()); // duplicate endDocument
      await w.close();
    })();
    const names: string[] = [];
    for await (const ev of r2e.readable) {
      names.push(ev.name);
      // intentionally do not read partBody -> triggers partBodyEmitted auto-dispose
    }
    await writeTask;
    await lockReader.cancel();
    expect(names).toEqual([
      "startPart",
      "partHeader",
      "partBody",
      "endPart",
      "startPart",
      "partHeader",
      "partBody",
      "endPart",
    ]);

    // skipDocument: true with flush without explicit EndDocument
    const r2eSkipFlush = new ResponseToEventTransformStream({ skipDocument: true });
    const wSkipFlush = r2eSkipFlush.writable.getWriter();
    const skipFlushWrite = (async () => {
      await wSkipFlush.write(new Response("only"));
      await wSkipFlush.close();
    })();
    const skipFlushNames: string[] = [];
    for await (await using ev of r2eSkipFlush.readable) {
      skipFlushNames.push(ev.name);
    }
    await skipFlushWrite;
    expect(skipFlushNames).toEqual(["startPart", "partHeader", "partBody", "endPart"]);

    // EndDocument without StartDocument + skipDocument: true
    const r2eEndOnlySkip = new ResponseToEventTransformStream({ skipDocument: true });
    const wEndOnlySkip = r2eEndOnlySkip.writable.getWriter();
    const endOnlySkipWrite = (async () => {
      await wEndOnlySkip.write(new EndDocumentEventClass());
      await wEndOnlySkip.close();
    })();
    const endOnlySkipNames: string[] = [];
    for await (await using ev of r2eEndOnlySkip.readable) {
      endOnlySkipNames.push(ev.name);
    }
    await endOnlySkipWrite;
    expect(endOnlySkipNames).toEqual([]);

    // StartDocument -> EndDocument (empty doc) + EndDocument without StartDocument
    const r2eEmpty = new ResponseToEventTransformStream();
    const wEmpty = r2eEmpty.writable.getWriter();
    const emptyWrite = (async () => {
      await wEmpty.write(new EndDocumentEventClass());
      await wEmpty.close();
    })();
    const emptyNames: string[] = [];
    for await (await using ev of r2eEmpty.readable) {
      emptyNames.push(ev.name);
    }
    await emptyWrite;
    expect(emptyNames).toEqual(["startDocument", "endDocument"]);

    // Explicit StartDocument + PartResponse + EndDocument with skipDocument: false
    const r2eFull = new ResponseToEventTransformStream();
    const wFull = r2eFull.writable.getWriter();
    const fullWrite = (async () => {
      await wFull.write(new StartDocumentEventClass());
      await wFull.write(new Response("body"));
      await wFull.write(new EndDocumentEventClass());
      await wFull.close();
    })();
    const fullNames: string[] = [];
    for await (await using ev of r2eFull.readable) {
      fullNames.push(ev.name);
      if (ev.name === "partBody") {
        // dispose twice to cover idempotent guard
        await ev[Symbol.asyncDispose]();
        await ev[Symbol.asyncDispose]();
      }
    }
    await fullWrite;
    expect(fullNames).toEqual(["startDocument", "startPart", "partHeader", "partBody", "endPart", "endDocument"]);

    // Cancel while activePartDispose is set & while pendingWrite is set
    const r2eCancel = new ResponseToEventTransformStream();
    const wCancel = r2eCancel.writable.getWriter();
    const wc1 = wCancel.write(new Response("x"));
    const cr = r2eCancel.readable.getReader();
    await cr.read(); // startDocument
    await cr.cancel("stop");
    await wc1.catch(() => {});

    const r2eCancel2 = new ResponseToEventTransformStream();
    const wCancel2 = r2eCancel2.writable.getWriter();
    const wc2 = wCancel2.write(new StartDocumentEventClass());
    await Promise.resolve(); // let sink.write set pendingWrite
    const cr2 = r2eCancel2.readable.getReader();
    await cr2.cancel("stop2");
    await expect(wc2).rejects.toBe("stop2");

    const r2eCancelAfter = new ResponseToEventTransformStream();
    await r2eCancelAfter.readable.cancel("already-cancelled");
    const wCancelAfter2 = r2eCancelAfter.writable.getWriter();
    await expect(wCancelAfter2.write(new StartDocumentEventClass())).rejects.toThrow("Stream cancelled");

    // Abort while pull is waiting
    const r2eAbort = new ResponseToEventTransformStream();
    const ar = r2eAbort.readable.getReader();
    const rp = ar.read();
    await r2eAbort.writable.abort(new Error("r2e-abort"));
    await expect(rp).rejects.toThrow("r2e-abort");
  });

  it("covers ResolveToEventReadableStream edge cases (ReadableStream, empty string, null Response, cancel, double close)", async () => {
    const serializer = new EventToBinaryTransformStream({ boundary: "RES" });
    const stream = new ResolveToEventReadableStream((r) => {
      r.startDocument();
      r.startPart();
      r.partHeader("Content-Disposition", "form-data; name=\"rs\"");
      r.partBody(streamFromBytes(encoder.encode("from-rs")));
      r.endPart();
      r.startPart();
      r.partHeader("Content-Disposition", "form-data; name=\"empty\"");
      r.partBody("");
      r.endPart();
      r.partResponse(new Response(null, {
        status: 204,
        headers: { "Content-Disposition": "form-data; name=\"nullresp\"" },
      }));
      r.endDocument();
      r.close();
      r.close(); // double close
    }).pipeThrough(serializer);

    const out: Record<string, string> = {};
    for await (await using part of parseResponse(new Response(stream, {
      headers: { "Content-Type": serializer.getContentType() },
    }))) {
      if (part.fieldName) out[part.fieldName] = await part.response.text();
    }
    expect(out).toEqual({ rs: "from-rs", empty: "", nullresp: "" });

    // Cancel before async callback errors
    let rejectCb!: (err: Error) => void;
    const cancelStream = new ResolveToEventReadableStream(() => new Promise<void>((_, reject) => {
      rejectCb = reject;
    }));
    await cancelStream.cancel();
    rejectCb(new Error("ignored-after-cancel"));
    await Promise.resolve();
  });

  it("covers parseResponse with Request, plain { headers, body }, and boundary override", async () => {
    const raw = "--OVR\r\nContent-Disposition: form-data; name=\"ok\"\r\n\r\nyes\r\n--OVR--";

    // Request with checkContentType: false + boundary override
    const req1 = new Request("https://example.com", {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: raw,
    });
    const out1: string[] = [];
    for await (await using p of parseResponse(req1, { checkContentType: false, boundary: "OVR" })) {
      out1.push(await p.response.text());
    }
    expect(out1).toEqual(["yes"]);

    // Plain { headers, body } ResponseLike object
    const out2: string[] = [];
    for await (await using p of parseResponse({
      headers: new Headers({ "Content-Type": "multipart/mixed; boundary=OVR" }),
      body: streamFromBytes(encoder.encode(raw)),
    })) {
      out2.push(await p.response.text());
    }
    expect(out2).toEqual(["yes"]);

    // Missing Content-Type & boundary when checkContentType: false
    expect(() => parseResponse(
      new Request("https://example.com", { method: "POST", body: new Uint8Array([1]) }),
      { checkContentType: false },
    )).toThrow(ResponseStreamError);
  });

  it("dispatches all MultipartHandler callbacks via BinaryToEventWritableStream (including skipped body & abort)", async () => {
    const raw = [
      "--W",
      "Content-Disposition: form-data; name=\"skip\"",
      "",
      "ignored",
      "--W",
      "Content-Disposition: form-data; name=\"keep\"",
      "",
      "kept",
      "--W--",
    ].join("\r\n");

    const seen: string[] = [];
    const bodies: string[] = [];
    let partIndex = 0;

    await streamFromBytes(encoder.encode(raw), 5).pipeTo(
      new BinaryToEventWritableStream(
        {
          onStartDocument: e => void seen.push(e.name),
          onEndDocument: e => void seen.push(e.name),
          onStartPart: e => void seen.push(e.name),
          onPartHeader: e => void seen.push(`${e.name}:${e.key}`),
          onPartBody: async (e) => {
            seen.push(e.name);
            partIndex++;
            if (partIndex === 1) return; // skip -> auto-disposed by await using
            bodies.push(await new Response(e.body).text());
          },
          onEndPart: e => void seen.push(e.name),
        },
        { boundary: "W" },
      ),
    );

    expect(bodies).toEqual(["kept"]);
    expect(seen).toEqual([
      "startDocument",
      "startPart",
      "partHeader:Content-Disposition",
      "partBody",
      "endPart",
      "startPart",
      "partHeader:Content-Disposition",
      "partBody",
      "endPart",
      "endDocument",
    ]);

    // Abort propagates cleanly without unhandled rejection
    const ws = new BinaryToEventWritableStream({}, { boundary: "W" });
    await ws.abort(new Error("aborted"));
  });
});
