# AGENTS.md

Guidelines and conventions for AI coding agents (and contributors) working in the `simple-api-stream` monorepo.

## 1. Project Overview & Requirements

- **Monorepo**: npm workspaces (`packages/*`) publishing format-specific packages under `@simple-api-stream/*`, plus runnable demos in `examples/*`.
- **Runtime**: Node.js `>= 24.x` (`engines.node`), ESM-only builds (`"type": "module"`, also loadable via Node.js `require(esm)`).
- **Zero external runtime dependencies**:
  - Format packages may depend only on `@simple-api-stream/core`.
  - Optional cross-format bridges (e.g. `./json`, `./toml`) must declare target format packages under `peerDependencies` with `peerDependenciesMeta.<pkg>.optional: true`.
- **Web Platform first**: Build on standard `ReadableStream`, `WritableStream`, `TransformStream`, `TextEncoder`/`TextDecoder`, `Response`/`Request`, and `URLSearchParams` so packages work across Node.js, browsers, Deno, and Bun.

## 2. Public API & Architecture Rules

- **Unified flat top-level exports (v2 style)**:
  - Export streams, parsers, error classes, option types, and event types flat from `packages/<name>/src/index.ts`. Do **not** export `events`, `streams`, `eventInterfaces`, or `interfaces` namespace objects.
  - Standard names:
    - Text formats: `TextToEventParser`, `TextToEventTransformStream`, `TextToEventWritableStream`, `EventToTextTransformStream`
    - Binary formats: `BinaryToEventParser`, `BinaryToEventTransformStream`, `BinaryToEventWritableStream`, `EventToBinaryTransformStream`
    - Shared: `EventToObjectTransformStream`, `ObjectToEventTransformStream`, `ResolveToEventReadableStream`, `parseResponse`, `StreamEvent`, `EventHandler`, `EventResolver`
  - `parseResponse` must accept `ResponseLike` (`Response`, `Request`, or `{ headers, body }`) via `@simple-api-stream/core`'s `responseToTextStream` / `responseToByteStream`.
- **Event classes are internal**:
  - Do **not** export concrete event classes from `src/index.ts` (legacy event class re-exports in `@simple-api-stream/core` and `@simple-api-stream/multipart` are `@deprecated`).
  - Format packages must **only** import event *interfaces* (types) and Fetch helpers from `@simple-api-stream/core`—implement each package's internal event classes (`src/event/*.ts`) independently against those interfaces.
- **Type-safe `mode` / option APIs**:
  - When a stream or `parseResponse` supports mode switching (e.g. `EventToObjectTransformStream`, `ObjectToEventTransformStream`), use constructor/function overloads so TypeScript guarantees exact input/output types both when options are omitted and for every `mode` variant. Verify static inference with `expectTypeOf` in tests.
- **Prototype-pollution safety**:
  - When building plain objects from untrusted keys, use `Object.defineProperty` and `Object.prototype.hasOwnProperty.call`.

## 3. Coding, Documentation & Testing Conventions

- **Language**: Write all code, comments, JSDoc, READMEs, CHANGELOG entries, and commit messages in **English** (Conventional Commits: `feat(...)`, `fix(...)`, `refactor(...)`, `chore(...)`, `docs(...)`).
- **ESM relative imports**: Always use explicit `.js` extensions on relative imports (`moduleResolution: "NodeNext"`).
- **Formatting & linting** (`eslint.config.mts`, `.editorconfig`):
  - 2-space indentation, LF line endings, double quotes, semicolons always, Stroustrup brace style (`}\nelse {`).
  - `@typescript-eslint/no-deprecated` is enforced as an `error`.
  - ESLint checks TypeScript, JSON/JSONC, and Markdown (`**/*.md`).
- **JSDoc**: Add English JSDoc comments to exported APIs, `*Options` properties, and parameterized functions/methods (including `@param`) so `.d.ts` files provide complete IntelliSense.
- **Colocated test files**:
  - Place unit tests next to each implementation file (`Foo.ts` ↔ `Foo.test.ts`) to match the file-nesting rules in `simple-api-stream.code-workspace`.
  - Split tests per module/stream rather than putting everything into a single `index.test.ts` (keep `index.test.ts` for cross-stream round-trip/integration tests).
  - Avoid calling `ReadableStream.from(...)` directly in `.test.ts` files without a helper—it is not in the default TypeScript DOM lib and fails `tsc --noEmit`.
- **100% line coverage**: CI enforces `--coverage.thresholds.lines=100` across the repository. Avoid dead code and cover all error/edge branches.

## 4. Checklist for Adding a New Package

When adding `packages/<name>`, update all of the following:

1. `packages/<name>/`: `package.json`, `tsconfig.json`, `tsconfig.build.json`, `vite.config.js`, `LICENSE`, `README.md`, and `src/**` (including colocated `*.test.ts`).
2. Root `package.json`: append `&& npm run build -w @simple-api-stream/<name>` to `"build"` (after `@simple-api-stream/core`) and update `"description"`.
3. Root `tsconfig.json`: add `{ "path": "./packages/<name>/tsconfig.build.json" }` to `"references"`.
4. `vitest.config.ts`: add `@simple-api-stream/<name>` (and any subpath exports) to `resolve.alias`.
5. `eslint.config.mts`: ensure `maximumDefaultProjectFileMatchCount_THIS_WILL_SLOW_DOWN_LINTING` is at least `(<number of packages> + 2)`.
6. `utils/smoke-test.ts`: register `<name>` in `packages` and add ESM, CJS `require()`, and `.d.ts` typecheck coverage.
7. `.github/workflows/publish.yml`: add `@simple-api-stream/<name>` to the `packages` array.
8. `README.md` & `CHANGELOG.md`: document the new package in root `README.md` and under `## [Unreleased]` in `CHANGELOG.md`.
9. Run `npm install` to link the new workspace and update `package-lock.json`.

## 5. Verification Commands

Run all checks below before committing or opening a PR (they mirror `.github/workflows/test.yml`):

```bash
npm run lint
npm run typecheck
npm run build
npm run test:smoke
npx vitest run --coverage.enabled true --coverage.thresholds.lines=100
```

- On Windows PowerShell with default `Restricted` execution policy, invoke `npm.cmd` / `npx.cmd` instead of `npm` / `npx`.

## 6. Changelog & Release Notes

- `CHANGELOG.md` follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/). Add upcoming user-facing changes under `## [Unreleased]`.
- Changes that do not affect published npm packages (e.g. `.config/configuration.winget`, CI tweaks, `AGENTS.md`) do not need a `CHANGELOG.md` entry or version bump.
