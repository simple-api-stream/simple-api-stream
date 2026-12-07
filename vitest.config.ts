import { resolve } from "path";
import { defineConfig, coverageConfigDefaults } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: [
      {
        find: "@simple-api-stream/core",
        replacement: resolve(import.meta.dirname, "packages/core/src/index.ts"),
      },
      {
        find: "@simple-api-stream/json",
        replacement: resolve(import.meta.dirname, "packages/json/src/index.ts"),
      },
      {
        find: "@simple-api-stream/xml/json",
        replacement: resolve(import.meta.dirname, "packages/xml/src/json/index.ts"),
      },
      {
        find: "@simple-api-stream/xml",
        replacement: resolve(import.meta.dirname, "packages/xml/src/index.ts"),
      },
      {
        find: "@simple-api-stream/csv/json",
        replacement: resolve(import.meta.dirname, "packages/csv/src/json/index.ts"),
      },
      {
        find: "@simple-api-stream/csv",
        replacement: resolve(import.meta.dirname, "packages/csv/src/index.ts"),
      },
      {
        find: "@simple-api-stream/toml/json",
        replacement: resolve(import.meta.dirname, "packages/toml/src/json/index.ts"),
      },
      {
        find: "@simple-api-stream/toml",
        replacement: resolve(import.meta.dirname, "packages/toml/src/index.ts"),
      },
      {
        find: "@simple-api-stream/ini/toml",
        replacement: resolve(import.meta.dirname, "packages/ini/src/toml/index.ts"),
      },
      {
        find: "@simple-api-stream/ini/json",
        replacement: resolve(import.meta.dirname, "packages/ini/src/json/index.ts"),
      },
      {
        find: "@simple-api-stream/ini",
        replacement: resolve(import.meta.dirname, "packages/ini/src/index.ts"),
      },
      {
        find: "@simple-api-stream/yaml/json",
        replacement: resolve(import.meta.dirname, "packages/yaml/src/json/index.ts"),
      },
      {
        find: "@simple-api-stream/yaml",
        replacement: resolve(import.meta.dirname, "packages/yaml/src/index.ts"),
      },
      {
        find: "@simple-api-stream/sse",
        replacement: resolve(import.meta.dirname, "packages/sse/src/index.ts"),
      },
      {
        find: "@simple-api-stream/cbor/json",
        replacement: resolve(import.meta.dirname, "packages/cbor/src/json/index.ts"),
      },
      {
        find: "@simple-api-stream/cbor",
        replacement: resolve(import.meta.dirname, "packages/cbor/src/index.ts"),
      },
      {
        find: "@simple-api-stream/msgpack/json",
        replacement: resolve(import.meta.dirname, "packages/msgpack/src/json/index.ts"),
      },
      {
        find: "@simple-api-stream/msgpack",
        replacement: resolve(import.meta.dirname, "packages/msgpack/src/index.ts"),
      },
      {
        find: "@simple-api-stream/multipart",
        replacement: resolve(import.meta.dirname, "packages/multipart/src/index.ts"),
      },
      {
        find: "@simple-api-stream/bson/json",
        replacement: resolve(import.meta.dirname, "packages/bson/src/json/index.ts"),
      },
      {
        find: "@simple-api-stream/bson",
        replacement: resolve(import.meta.dirname, "packages/bson/src/index.ts"),
      },
      {
        find: "@simple-api-stream/protobuf",
        replacement: resolve(import.meta.dirname, "packages/protobuf/src/index.ts"),
      },
      {
        find: "@simple-api-stream/urlencoded",
        replacement: resolve(import.meta.dirname, "packages/urlencoded/src/index.ts"),
      },
    ],
  },
  test: {
    isolate: false,
    coverage: {
      reporter: ["cobertura", "text", "json-summary", "json"],
      reportsDirectory: "./TestResults/coverage",
      exclude: [
        ...coverageConfigDefaults.exclude,
        "utils/**/*.ts",
        "packages/*/vite.config.js",
        "examples/**",
      ],
    },
  },
});
