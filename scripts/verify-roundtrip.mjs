#!/usr/bin/env node
/**
 * The round trip with a real build at the end:
 *
 *   download → git → hand edits → import → return report → second
 *   download → README merge commands → npm install → npm run build
 *
 * scripts/roundtrip-core.mjs does the trip; this script also builds the
 * merged project, so a merge that keeps every byte but no longer builds
 * fails here.
 *
 * Usage:
 *   node scripts/verify-roundtrip.mjs [site.json] [--astro] [--keep]
 */
import { execFileSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runRoundTrip } from "./roundtrip-core.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const args = process.argv.slice(2);
const target = args.includes("--astro") ? "astro" : "next";
const keep = args.includes("--keep");
const sitePath = args.find((a) => !a.startsWith("--")) ?? "data/demos/mimarlik.json";

const run = (cmd, cmdArgs, cwd) => execFileSync(cmd, cmdArgs, { cwd, stdio: "pipe", encoding: "utf8" });
// The bundle and lib/import-core (TypeScript) compiled the way the unit tests use them.
run(process.execPath, [join(ROOT, "scripts", "test.mjs"), "--build-only"], ROOT);

const bundle = await import(join(ROOT, "generated", "files.mjs"));
const importCore = await import(join(ROOT, ".test-build", "lib", "import-core.js"));
const site = JSON.parse(readFileSync(isAbsolute(sitePath) ? sitePath : join(ROOT, sitePath), "utf8"));

const fail = [];
const ok = (m) => console.log(`  \x1b[32m✓\x1b[0m ${m}`);
const bad = (m) => {
  console.log(`  \x1b[31m✗\x1b[0m ${m}`);
  fail.push(m);
};

console.log(`\n\x1b[1m▸ Round trip — ${sitePath}${target === "astro" ? " (Astro)" : ""}\x1b[0m`);
const r = await runRoundTrip(site, bundle, importCore, { target });
for (const [done, what] of [
  [r.blockKept, `the hand edit in ${r.blockPath} kept`],
  [r.routeKept, `the added ${r.routePath} kept`],
  [r.deletionKept, `the deleted ${r.deleted} stayed deleted`],
  [r.handEditKept, "the hand edit in content/site.json kept"],
  [r.studioChangeArrived, "the studio's new content arrived"],
  [r.imageKept !== false, "the uploaded image travelled"],
  [r.postKept !== false && r.postImported !== false, "the blog post added by hand came in and was kept"],
  [r.check.code === 0, "npm run check passes on the merged content"],
  [r.status === "", "the merge left nothing uncommitted"],
]) {
  if (done) ok(what);
  else bad(what);
}
const counts = Object.entries(r.report.counts)
  .filter(([, n]) => n)
  .map(([s, n]) => `${s} ${n}`)
  .join(", ");
ok(`return report: ${counts}`);

console.log("\n\x1b[1m▸ npm install && npm run build\x1b[0m");
const npm = (cmdArgs) => {
  const npmScript = process.env.npm_execpath;
  return npmScript && /\.c?js$/.test(npmScript)
    ? run(process.execPath, [npmScript, ...cmdArgs], r.app)
    : execFileSync("npm", cmdArgs, { cwd: r.app, stdio: "pipe", encoding: "utf8", shell: process.platform === "win32" });
};
try {
  npm(["install", "--no-audit", "--no-fund", "--prefer-offline", "--loglevel=error"]);
  ok("dependencies installed");
  npm(["run", "build"]);
  ok("the merged project builds");
} catch (err) {
  bad(`build FAILED:\n${err.stdout ?? ""}${err.stderr ?? ""}`);
}

if (keep) console.log(`\nTemporary folder kept: ${r.app}`);
else rmSync(r.work, { recursive: true, force: true });
if (fail.length) {
  console.log(`\n\x1b[31m\x1b[1mFAILED — ${fail.length} problems\x1b[0m`);
  process.exit(1);
}
console.log("\n\x1b[32m\x1b[1mALL PASSED\x1b[0m");
