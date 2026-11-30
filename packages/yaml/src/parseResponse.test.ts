import { ResponseStreamError } from "@simple-api-stream/core";
import { describe, expect, it } from "vitest";
import { parseResponse } from "./index.js";

describe("parseResponse", () => {
  it("parses application/yaml and text/yaml Responses", async () => {
    const res = new Response("---\nname: demo\n---\nname: second\n", {
      headers: { "content-type": "application/yaml; charset=utf-8" },
    });
    expect(await Array.fromAsync(parseResponse(res))).toEqual([
      { name: "demo" },
      { name: "second" },
    ]);
  });

  it("rejects unexpected or missing Content-Type by default", () => {
    expect(() => parseResponse(new Response("a: 1", { headers: { "content-type": "application/json" } })))
      .toThrow(ResponseStreamError);
    expect(() => parseResponse(new Response(new ReadableStream())))
      .toThrow(ResponseStreamError);
  });
});
