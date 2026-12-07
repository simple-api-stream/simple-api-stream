import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

type WorkspacePackageJson = {
  name: string
  dependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
  scripts?: Record<string, string>
};

const rootDir = resolve(import.meta.dirname, "..");
const packagesDir = join(rootDir, "packages");
const npmExecPath = process.env.npm_execpath;
const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";

function loadWorkspacePackages(): Map<string, WorkspacePackageJson> {
  const result = new Map<string, WorkspacePackageJson>();
  const dirs = readdirSync(packagesDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort();

  for (const dir of dirs) {
    const pkgPath = join(packagesDir, dir, "package.json");
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as WorkspacePackageJson;
    if (pkg.scripts?.build) {
      result.set(pkg.name, pkg);
    }
  }
  return result;
}

function sortTopologically(packages: Map<string, WorkspacePackageJson>): string[] {
  const ordered: string[] = [];
  const visiting = new Set<string>();
  const visited = new Set<string>();

  const visit = (name: string): void => {
    if (visited.has(name)) return;
    if (visiting.has(name)) {
      throw new Error(`Circular workspace dependency detected involving ${name}`);
    }
    visiting.add(name);

    const pkg = packages.get(name)!;
    const deps = [
      ...Object.keys(pkg.dependencies ?? {}),
      ...Object.keys(pkg.peerDependencies ?? {}),
    ]
      .filter(dep => packages.has(dep))
      .sort();

    for (const dep of deps) {
      visit(dep);
    }

    visiting.delete(name);
    visited.add(name);
    ordered.push(name);
  };

  for (const name of [...packages.keys()].sort()) {
    visit(name);
  }

  return ordered;
}

function buildWorkspace(pkgName: string): void {
  const args = ["run", "build", "-w", pkgName];
  if (npmExecPath) {
    execFileSync(process.execPath, [npmExecPath, ...args], {
      cwd: rootDir,
      stdio: "inherit",
    });
    return;
  }
  execFileSync(npmCmd, args, {
    cwd: rootDir,
    shell: process.platform === "win32",
    stdio: "inherit",
  });
}

const packages = loadWorkspacePackages();
const buildOrder = sortTopologically(packages);

for (const pkgName of buildOrder) {
  buildWorkspace(pkgName);
}
