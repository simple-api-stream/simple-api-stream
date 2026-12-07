import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import json from "@eslint/json";
import markdown from "@eslint/markdown";
import { defineConfig, globalIgnores } from "eslint/config";
import stylistic from "@stylistic/eslint-plugin";

const workspacePackageCount = readdirSync(resolve(import.meta.dirname, "packages"), { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .length;

export default defineConfig([
  globalIgnores([
    `**/dist/**`,
  ]),
  { files: [`**/*.{js,mjs,cjs,ts,mts,cts}`], plugins: { js }, extends: [js.configs.recommended] },
  { files: [`**/*.{js,mjs,cjs,ts,mts,cts}`], languageOptions: { globals: { ...globals.browser, ...globals.node } } },
  {
    files: [`**/*.{js,mjs,cjs,ts,mts,cts}`],
    plugins: {
      "@stylistic": stylistic,
      "@typescript-eslint": tseslint.plugin,
    },
    extends: [
      stylistic.configs.recommended,
      tseslint.configs.recommendedTypeChecked,
    ],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: {
        projectService: {
          allowDefaultProject: [
            "eslint.config.mts",
            "vitest.config.ts",
            "packages/*/vite.config.js",
          ],
          maximumDefaultProjectFileMatchCount_THIS_WILL_SLOW_DOWN_LINTING: workspacePackageCount + 4,
        },
      },
    },
    rules: {
      "semi": [`error`],
      "@stylistic/semi": ["error", "always"],
      "no-unused-vars": [`off`],
      "@typescript-eslint/no-unused-vars": [`error`, {
        argsIgnorePattern: `^_`,
        // catch も同様のルール
        caughtErrorsIgnorePattern: `^_`,
        destructuredArrayIgnorePattern: `^_`,
        varsIgnorePattern: `^_`,
      }],
      "@stylistic/quotes": [`error`, "double", { allowTemplateLiterals: "always" }],
      "@typescript-eslint/no-deprecated": [`error`],
    },
  },
  {
    files: [`**/*.json`],
    ignores: [
      `**/tsconfig.json`,
      `**/package-lock.json`,
      `**/.vscode/*.json`,
    ],
    plugins: { json },
    language: `json/json`,
    extends: [
      json.configs.recommended,
    ],
  },
  {
    files: [
      `**/tsconfig.json`,
      `**/*.code-workspace`,
      `**/.vscode/*.json`,
    ],
    plugins: { json },
    language: "json/jsonc",
    languageOptions: {
      allowTrailingCommas: true,
    },
    extends: [
      json.configs.recommended,
    ],
  },
  {
    files: [`**/*.md`],
    plugins: { markdown },
    language: `markdown/gfm`,
    extends: [
      markdown.configs.recommended,
    ],
  },
]);
