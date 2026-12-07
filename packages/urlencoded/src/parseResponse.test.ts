import { describe, expect, expectTypeOf, it } from "vitest";
import { ResponseStreamError } from "@simple-api-stream/core";
import type { UrlEncodedEntry, UrlEncodedObject } from "./EventToObjectTransformStream.js";
import { parseResponse } from "./parseResponse.js";

describe("parseResponse", () => {
  it("infers mode-specific return types and handles charset", async () => {
    const makeReq = () => new Request("https://example.com/submit", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded; charset=utf-8" },
      body: "user=Alice+Smith&role=admin&role=editor",
    });

    const defaultStream = parseResponse(makeReq());
    expectTypeOf(defaultStream).toEqualTypeOf<ReadableStream<UrlEncodedEntry>>();
    expect(await Array.fromAsync(defaultStream)).toEqual([
      ["user", "Alice Smith"],
      ["role", "admin"],
      ["role", "editor"],
    ]);

    const uspStream = parseResponse(makeReq(), { object: { mode: "urlSearchParams" } });
    expectTypeOf(uspStream).toEqualTypeOf<ReadableStream<URLSearchParams>>();
    const [usp] = await Array.fromAsync(uspStream);
    expect(usp.getAll("role")).toEqual(["admin", "editor"]);

    const objStream = parseResponse(makeReq(), { object: { mode: "object" } });
    expectTypeOf(objStream).toEqualTypeOf<ReadableStream<UrlEncodedObject>>();
    const [obj] = await Array.fromAsync(objStream);
    expect(obj).toEqual({ user: "Alice Smith", role: ["admin", "editor"] });

    const lastStream = parseResponse(makeReq(), { object: { mode: "object", duplicates: "last" } });
    expectTypeOf(lastStream).toEqualTypeOf<ReadableStream<Record<string, string>>>();
    const [lastObj] = await Array.fromAsync(lastStream);
    expect(lastObj).toEqual({ user: "Alice Smith", role: "editor" });

    const arrayStream = parseResponse(makeReq(), { object: { mode: "object", duplicates: "array" } });
    expectTypeOf(arrayStream).toEqualTypeOf<ReadableStream<Record<string, string[]>>>();
    const [arrObj] = await Array.fromAsync(arrayStream);
    expect(arrObj).toEqual({ user: ["Alice Smith"], role: ["admin", "editor"] });

    // Shift_JIS charset extracted from Content-Type
    const sjisRes = new Response("word=%82%A0", {
      headers: { "content-type": "application/x-www-form-urlencoded; charset=shift_jis" },
    });
    expect(await Array.fromAsync(parseResponse(sjisRes))).toEqual([["word", "あ"]]);

    // Custom mapEntry without charset parameter
    const resNoCharset = new Response("a=1&b=2", {
      headers: { "content-type": "application/x-www-form-urlencoded" },
    });
    const mappedStream = parseResponse(resNoCharset, {
      object: { mapEntry: ({ key, value }) => `${key}:${value}` },
    });
    expectTypeOf(mappedStream).toEqualTypeOf<ReadableStream<string>>();
    expect(await Array.fromAsync(mappedStream)).toEqual(["a:1", "b:2"]);
  });

  it("validates Content-Type, status, and body", () => {
    const badCt = new Response("a=1", { headers: { "content-type": "text/plain" } });
    expect(() => parseResponse(badCt)).toThrow(ResponseStreamError);

    const badStatus = new Response("a=1", {
      status: 400,
      headers: { "content-type": "application/x-www-form-urlencoded" },
    });
    expect(() => parseResponse(badStatus, { checkOk: true })).toThrow(ResponseStreamError);

    const nullBody = {
      headers: new Headers({ "content-type": "application/x-www-form-urlencoded" }),
      body: null,
    };
    expect(() => parseResponse(nullBody)).toThrow(ResponseStreamError);
  });
});
