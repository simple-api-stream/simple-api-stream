import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { defineConfig, coverageConfigDefaults } from "vitest/config";

type WorkspacePackageJson = {
  name: string
  exports?: Record<string, unknown>
};

function createWorkspaceAliases(): Array<{ find: string, replacement: string }> {
  const packagesDir = resolve(import.meta.dirname, "packages");
  const aliases: Array<{ find: string, replacement: string }> = [];

  const dirs = readdirSync(packagesDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort();

  for (const dir of dirs) {
    const pkgDir = join(packagesDir, dir);
    const pkg = JSON.parse(readFileSync(join(pkgDir, "package.json"), "utf8")) as WorkspacePackageJson;
    const exportKeys = Object.keys(pkg.exports ?? { ".": true }).sort((a, b) => b.length - a.length);

    for (const subpath of exportKeys) {
      if (subpath === ".") {
        aliases.push({
          find: pkg.name,
          replacement: resolve(pkgDir, "src/index.ts"),
        });
      }
      else if (subpath.startsWith("./")) {
        const rel = subpath.slice(2);
        aliases.push({
          find: `${pkg.name}/${rel}`,
          replacement: resolve(pkgDir, `src/${rel}/index.ts`),
        });
      }
    }
  }

  return aliases;
}

export default defineConfig({
  resolve: {
    alias: createWorkspaceAliases(),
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
