#!/usr/bin/env node
/**
 * Unit tests — node:test, no new dependency.
 *
 * Node 22 cannot run TypeScript without a flag. The modules under test are
 * compiled with the project's tsc into .test-build/ and imported from
 * there; the tests live under tests/ as .mjs.
 *
 * The compiled output is ESM but uses extensionless imports ("./schema"),
 * which Node cannot resolve — so the import specifiers are completed with
 * .js here. Bundlers normally do this themselves; there is no bundler when
 * tests run.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, ".test-build");

function run(cmd, args) {
  const r = spawnSync(cmd, args, { cwd: ROOT, stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

// The export tests read generated/files.mjs; refresh it so they don't pass
// with the old bundle and break with the new one.
run(process.execPath, [join(ROOT, "scripts", "bundle.mjs")]);

rmSync(OUT, { recursive: true, force: true });
// .bin/tsc is .cmd on Windows; Node does not run it without a shell. The package's own script is the same everywhere.
run(process.execPath, [join(ROOT, "node_modules", "typescript", "bin", "tsc"), "-p", "tsconfig.test.json"]);

/** Add .js to extensionless relative imports. */
function fix(directory) {
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      fix(path);
      continue;
    }
    if (!name.endsWith(".js")) continue;
    const s = readFileSync(path, "utf8").replace(
      /(from\s+")(\.[^"]*?)(")/g,
      (full, a, modPath, b) => (/\.(js|mjs|json)$/.test(modPath) ? full : `${a}${modPath}.js${b}`),
    );
    writeFileSync(path, s);
  }
}
fix(OUT);

// --build-only: other scripts (verify-roundtrip) need the compiled modules, not the tests.
if (process.argv.includes("--build-only")) process.exit(0);

// Give the files one by one instead of the folder: Node 22+ reads the
// "--test tests/" argument as a file/glob, not a folder, and finds no
// tests at all.
const tests = readdirSync(join(ROOT, "tests"))
  .filter((name) => name.endsWith(".test.mjs"))
  .sort()
  .map((name) => join("tests", name));
run(process.execPath, ["--test", ...tests]);
