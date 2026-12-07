import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const rootDir = resolve(import.meta.dirname, "..");
const npmExecPath = process.env.npm_execpath;
const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
const tscScript = resolve(rootDir, "node_modules", "typescript", "bin", "tsc");

const packages = [
  "core",
  "json",
  "xml",
  "csv",
  "toml",
  "ini",
  "yaml",
  "sse",
  "cbor",
  "msgpack",
  "multipart",
  "bson",
  "protobuf",
  "urlencoded",
  "tar",
];

function runNpm(args: string[], cwd: string, cacheDir: string): string {
  const env = { ...process.env, npm_config_cache: cacheDir };
  if (npmExecPath) {
    return execFileSync(process.execPath, [npmExecPath, ...args], {
      cwd,
      env,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  }
  return execFileSync(npmCmd, args, {
    cwd,
    env,
    encoding: "utf8",
    shell: process.platform === "win32",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function runNode(args: string[], cwd: string): string {
  return execFileSync(process.execPath, args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

const tempRoot = mkdtempSync(join(tmpdir(), "simple-api-stream-smoke-"));
const packDir = join(tempRoot, "tarballs");
const cacheDir = join(tempRoot, "npm-cache");
const consumerDir = join(tempRoot, "consumer");

try {
  mkdirSync(packDir, { recursive: true });
  mkdirSync(cacheDir, { recursive: true });
  mkdirSync(consumerDir, { recursive: true });

  console.log(`1. Packing all ${packages.length} workspace packages...`);
  const tarballs: string[] = [];
  for (const pkg of packages) {
    const pkgDir = join(rootDir, "packages", pkg);
    const out = runNpm(["pack", "--silent", "--pack-destination", packDir], pkgDir, cacheDir).trim();
    const tgzName = out.split(/\r?\n/).pop()!.trim();
    tarballs.push(join(packDir, tgzName));
  }

  console.log("2. Installing packed tarballs into isolated consumer directory...");
  writeFileSync(
    join(consumerDir, "package.json"),
    JSON.stringify({ name: "smoke-consumer", private: true, type: "module" }, null, 2),
  );
  runNpm(["install", "--offline", "--no-audit", "--no-fund", ...tarballs], consumerDir, cacheDir);

  console.log("3. Running ESM import & end-to-end runtime smoke test...");
  writeFileSync(
    join(consumerDir, "smoke.mjs"),
    `import assert from "node:assert/strict";
import * as core from "@simple-api-stream/core";
import * as json from "@simple-api-stream/json";
import * as xml from "@simple-api-stream/xml";
import * as csv from "@simple-api-stream/csv";
import * as toml from "@simple-api-stream/toml";
import * as ini from "@simple-api-stream/ini";
import * as yaml from "@simple-api-stream/yaml";
import * as sse from "@simple-api-stream/sse";
import * as cbor from "@simple-api-stream/cbor";
import * as msgpack from "@simple-api-stream/msgpack";
import * as multipart from "@simple-api-stream/multipart";
import * as bson from "@simple-api-stream/bson";
import * as protobuf from "@simple-api-stream/protobuf";
import * as urlencoded from "@simple-api-stream/urlencoded";
import * as tar from "@simple-api-stream/tar";

import * as bsonJson from "@simple-api-stream/bson/json";
import * as cborJson from "@simple-api-stream/cbor/json";
import * as csvJson from "@simple-api-stream/csv/json";
import * as iniJson from "@simple-api-stream/ini/json";
import * as iniToml from "@simple-api-stream/ini/toml";
import * as msgpackJson from "@simple-api-stream/msgpack/json";
import * as sseJson from "@simple-api-stream/sse/json";
import * as tomlJson from "@simple-api-stream/toml/json";
import * as urlencodedJson from "@simple-api-stream/urlencoded/json";
import * as xmlJson from "@simple-api-stream/xml/json";
import * as yamlJson from "@simple-api-stream/yaml/json";

assert.equal(typeof core.responseToTextStream, "function");
assert.equal(typeof core.responseToByteStream, "function");

for (const [name, mod] of Object.entries({ json, xml, csv, toml, ini, yaml })) {
  assert.equal(typeof mod.TextToEventTransformStream, "function", name + ".TextToEventTransformStream");
  assert.equal(typeof mod.EventToTextTransformStream, "function", name + ".EventToTextTransformStream");
  assert.equal(typeof mod.EventToObjectTransformStream, "function", name + ".EventToObjectTransformStream");
  assert.equal(typeof mod.ObjectToEventTransformStream, "function", name + ".ObjectToEventTransformStream");
  assert.equal(typeof mod.ResolveToEventReadableStream, "function", name + ".ResolveToEventReadableStream");
  assert.equal(typeof mod.parseResponse, "function", name + ".parseResponse");
  assert.equal("events" in mod, false, name + " must not export events");
  assert.equal("streams" in mod, false, name + " must not export streams");
}

for (const [name, mod] of Object.entries({ cbor, msgpack, bson, protobuf, urlencoded, tar })) {
  assert.equal(typeof mod.BinaryToEventTransformStream, "function", name + ".BinaryToEventTransformStream");
  assert.equal(typeof mod.EventToBinaryTransformStream, "function", name + ".EventToBinaryTransformStream");
  assert.equal(typeof mod.EventToObjectTransformStream, "function", name + ".EventToObjectTransformStream");
  assert.equal(typeof mod.ObjectToEventTransformStream, "function", name + ".ObjectToEventTransformStream");
  assert.equal(typeof mod.parseResponse, "function", name + ".parseResponse");
}

assert.equal(typeof multipart.BinaryToEventTransformStream, "function");
assert.equal(typeof multipart.BinaryToEventWritableStream, "function");
assert.equal(typeof multipart.EventToBinaryTransformStream, "function");
assert.equal(typeof multipart.EventToResponseTransformStream, "function");
assert.equal(typeof multipart.ResponseToEventTransformStream, "function");
assert.equal(typeof multipart.ResolveToEventReadableStream, "function");
assert.equal(typeof multipart.parseResponse, "function");

assert.equal(typeof sse.TextToEventTransformStream, "function");
assert.equal(typeof sse.TextToEventWritableStream, "function");
assert.equal(typeof sse.EventToTextTransformStream, "function");
assert.equal(typeof sse.EventToObjectTransformStream, "function");
assert.equal(typeof sse.ObjectToEventTransformStream, "function");
assert.equal(typeof sse.ResolveToEventReadableStream, "function");
assert.equal(typeof sse.parseResponse, "function");

assert.equal(typeof urlencoded.TextToEventTransformStream, "function");
assert.equal(typeof urlencoded.TextToEventWritableStream, "function");
assert.equal(typeof urlencoded.EventToTextTransformStream, "function");

assert.equal(typeof bsonJson.BSONEventToJSONEventTransformStream, "function");
assert.equal(typeof bsonJson.JSONEventToBSONEventTransformStream, "function");

assert.equal(typeof cborJson.CBOREventToJSONEventTransformStream, "function");
assert.equal(typeof cborJson.JSONEventToCBOREventTransformStream, "function");
assert.equal(typeof csvJson.CSVEventToJSONEventTransformStream, "function");
assert.equal(typeof csvJson.JSONEventToCSVEventTransformStream, "function");
assert.equal(typeof iniJson.INIEventToJSONEventTransformStream, "function");
assert.equal(typeof iniJson.JSONEventToINIEventTransformStream, "function");
assert.equal(typeof iniToml.INIEventToTOMLEventTransformStream, "function");
assert.equal(typeof iniToml.TOMLEventToINIEventTransformStream, "function");
assert.equal(typeof msgpackJson.MsgPackEventToJSONEventTransformStream, "function");
assert.equal(typeof msgpackJson.JSONEventToMsgPackEventTransformStream, "function");
assert.equal(typeof sseJson.SSEEventToJSONEventTransformStream, "function");
assert.equal(typeof sseJson.JSONEventToSSEEventTransformStream, "function");
assert.equal(typeof tomlJson.TOMLEventToJSONEventTransformStream, "function");
assert.equal(typeof tomlJson.JSONEventToTOMLEventTransformStream, "function");
assert.equal(typeof urlencodedJson.UrlEncodedEventToJSONEventTransformStream, "function");
assert.equal(typeof urlencodedJson.JSONEventToUrlEncodedEventTransformStream, "function");
assert.equal(typeof xmlJson.XMLEventToJSONEventTransformStream, "function");
assert.equal(typeof xmlJson.JSONEventToXMLEventTransformStream, "function");
assert.equal(typeof yamlJson.YAMLEventToJSONEventTransformStream, "function");
assert.equal(typeof yamlJson.JSONEventToYAMLEventTransformStream, "function");

const fromText = (text) => new ReadableStream({
  start(c) {
    c.enqueue(text);
    c.close();
  },
});

const [parsedJson] = await Array.fromAsync(
  fromText('{"a":1,"b":[true,null]}')
    .pipeThrough(new json.TextToEventTransformStream())
    .pipeThrough(new json.EventToObjectTransformStream()),
);
assert.deepEqual(parsedJson, { a: 1, b: [true, null] });

const [yamlToJsonObj] = await Array.fromAsync(
  fromText("name: test\\nitems:\\n  - 1\\n  - 2\\n")
    .pipeThrough(new yaml.TextToEventTransformStream())
    .pipeThrough(new yamlJson.YAMLEventToJSONEventTransformStream())
    .pipeThrough(new json.EventToObjectTransformStream()),
);
assert.deepEqual(yamlToJsonObj, { name: "test", items: [1, 2] });
console.log("ESM smoke test passed.");
`,
  );
  runNode(["smoke.mjs"], consumerDir);

  console.log("4. Running CJS require() compatibility smoke test...");
  writeFileSync(
    join(consumerDir, "smoke.cjs"),
    `const assert = require("node:assert/strict");
const specifiers = [
  "@simple-api-stream/core",
  "@simple-api-stream/json",
  "@simple-api-stream/xml",
  "@simple-api-stream/csv",
  "@simple-api-stream/toml",
  "@simple-api-stream/ini",
  "@simple-api-stream/yaml",
  "@simple-api-stream/sse",
  "@simple-api-stream/cbor",
  "@simple-api-stream/msgpack",
  "@simple-api-stream/multipart",
  "@simple-api-stream/bson",
  "@simple-api-stream/protobuf",
  "@simple-api-stream/urlencoded",
  "@simple-api-stream/tar",
  "@simple-api-stream/bson/json",
  "@simple-api-stream/cbor/json",
  "@simple-api-stream/csv/json",
  "@simple-api-stream/ini/json",
  "@simple-api-stream/ini/toml",
  "@simple-api-stream/msgpack/json",
  "@simple-api-stream/sse/json",
  "@simple-api-stream/toml/json",
  "@simple-api-stream/urlencoded/json",
  "@simple-api-stream/xml/json",
  "@simple-api-stream/yaml/json",
];
for (const s of specifiers) {
  const mod = require(s);
  assert.ok(mod && Object.keys(mod).length > 0, "require(" + s + ") should return exports");
}
console.log("CJS require() smoke test passed.");
`,
  );
  runNode(["smoke.cjs"], consumerDir);

  console.log("5. Running TypeScript declaration (.d.ts) typecheck...");
  writeFileSync(
    join(consumerDir, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        target: "ESNext",
        module: "NodeNext",
        moduleResolution: "NodeNext",
        strict: true,
        noEmit: true,
        skipLibCheck: false,
      },
      include: ["smoke-types.ts"],
    }, null, 2),
  );
  writeFileSync(
    join(consumerDir, "smoke-types.ts"),
    `import * as json from "@simple-api-stream/json";
import * as xml from "@simple-api-stream/xml";
import * as csv from "@simple-api-stream/csv";
import * as toml from "@simple-api-stream/toml";
import * as ini from "@simple-api-stream/ini";
import * as yaml from "@simple-api-stream/yaml";
import * as sse from "@simple-api-stream/sse";
import * as cbor from "@simple-api-stream/cbor";
import * as msgpack from "@simple-api-stream/msgpack";
import * as multipart from "@simple-api-stream/multipart";
import * as bson from "@simple-api-stream/bson";
import * as protobuf from "@simple-api-stream/protobuf";
import * as urlencoded from "@simple-api-stream/urlencoded";
import * as tar from "@simple-api-stream/tar";
import { BSONEventToJSONEventTransformStream } from "@simple-api-stream/bson/json";
import { CBOREventToJSONEventTransformStream } from "@simple-api-stream/cbor/json";
import { CSVEventToJSONEventTransformStream } from "@simple-api-stream/csv/json";
import { INIEventToJSONEventTransformStream } from "@simple-api-stream/ini/json";
import { INIEventToTOMLEventTransformStream } from "@simple-api-stream/ini/toml";
import { MsgPackEventToJSONEventTransformStream } from "@simple-api-stream/msgpack/json";
import { SSEEventToJSONEventTransformStream } from "@simple-api-stream/sse/json";
import { TOMLEventToJSONEventTransformStream } from "@simple-api-stream/toml/json";
import { UrlEncodedEventToJSONEventTransformStream } from "@simple-api-stream/urlencoded/json";
import { XMLEventToJSONEventTransformStream } from "@simple-api-stream/xml/json";
import { YAMLEventToJSONEventTransformStream } from "@simple-api-stream/yaml/json";

const jsonEv: json.StreamEvent = { name: "startMap" };
const yamlEv: yaml.StreamEvent = { name: "startArray" };
const sseEv: sse.StreamEvent = { name: "message", data: "hi" };
const cborEv: cbor.StreamEvent = { name: "startMap" };
const mpEv: msgpack.StreamEvent = { name: "startMap" };
const bsonEv: bson.StreamEvent = { name: "startMap" };
const pbEv: protobuf.StreamEvent = { name: "startMessage" };
const ueEv: urlencoded.StreamEvent = { name: "entry", key: "k", value: "v" };
const tarEv: tar.StreamEvent = { name: "startDocument", kind: "tar", async [Symbol.asyncDispose]() {} };
const multipartEv: multipart.StreamEvent = { name: "startPart", async [Symbol.asyncDispose]() {} };
const xmlEv: xml.StreamEvent = { name: "text", text: "x" };
const csvEv: csv.StreamEvent = { name: "column", value: "v", index: 0 };
const tomlEv: toml.StreamEvent = { name: "table", path: ["a"] };
const iniEv: ini.StreamEvent = { name: "entry", key: "k", value: "v" };

void [
  jsonEv, yamlEv, sseEv, cborEv, mpEv, bsonEv, pbEv, ueEv, tarEv, multipartEv, xmlEv, csvEv, tomlEv, iniEv,
  BSONEventToJSONEventTransformStream,
  CBOREventToJSONEventTransformStream,
  CSVEventToJSONEventTransformStream,
  INIEventToJSONEventTransformStream,
  INIEventToTOMLEventTransformStream,
  MsgPackEventToJSONEventTransformStream,
  SSEEventToJSONEventTransformStream,
  TOMLEventToJSONEventTransformStream,
  UrlEncodedEventToJSONEventTransformStream,
  XMLEventToJSONEventTransformStream,
  YAMLEventToJSONEventTransformStream,
];
`,
  );
  runNode([tscScript, "--noEmit", "-p", join(consumerDir, "tsconfig.json")], consumerDir);
  console.log("All consumer smoke tests passed!");
}
finally {
  rmSync(tempRoot, { recursive: true, force: true });
}
