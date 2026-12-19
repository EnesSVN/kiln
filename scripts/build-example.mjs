#!/usr/bin/env node
/**
 * Example output repo — produced on demand (`npm run build:example`), NOT
 * KEPT in the repo.
 *
 * The claim "the files you download are the same files the studio runs" is
 * best shown with a real output. But committing that output to the repo
 * would create a second copy to keep in sync by hand: a block changes, the
 * example goes stale and the claim quietly becomes a lie.
 *
 * So the example is produced from scratch on every run. A CI job could
 * publish it as an artifact or push it to a separate repo (there is no
 * such job today); only this script lives in the source repo. The output
 * is under dist/: tsconfig excludes it, so typecheck does not break.
 *
 * Usage:
 *   node scripts/build-example.mjs                    # data/demos/kepenk.json
 *   node scripts/build-example.mjs data/demos/bahce.json --out dist/example
 *   node scripts/build-example.mjs --all              # all demos
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { MARKUP_CHARS, deleteBlocker } from "./example-output.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? undefined : args[i + 1];
};

const OUT_DIR = resolve(ROOT, flag("out") ?? "dist/example");
const all = args.includes("--all");
const given = args.find((a) => !a.startsWith("--") && a.endsWith(".json"));

const sites = all
  ? readdirSync(join(ROOT, "data", "demos"))
      .filter((f) => f.endsWith(".json"))
      .map((f) => join("data", "demos", f))
  : [given ?? join("data", "demos", "kepenk.json")];

// Before deleting, before anything is produced: so a wrong --out does not
// delete the repo or another folder.
const blocker = deleteBlocker(OUT_DIR, ROOT);
if (blocker) {
  console.error(`[example] ${OUT_DIR} was not deleted (${blocker}). Give another --out.`);
  process.exit(1);
}

// Let the example come from today's blocks: if generated/files.mjs was
// stale (a block changed, bundle did not run), the example was produced
// with the old code.
execFileSync(process.execPath, [join(ROOT, "scripts", "bundle.mjs")], { stdio: "inherit" });

const JSZip = (await import("jszip")).default;
const { buildProjectFiles } = await import(join(ROOT, "lib", "export-core.mjs"));
const bundle = await import(join(ROOT, "generated", "files.mjs"));

rmSync(OUT_DIR, { recursive: true, force: true });
mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(join(OUT_DIR, MARKUP_CHARS), "Output of node scripts/build-example.mjs; deleted when produced again.\n");

let totalFiles = 0;
for (const path of sites) {
  const absolute = isAbsolute(path) ? path : join(ROOT, path);
  const site = JSON.parse(readFileSync(absolute, "utf8"));
  const name = path.split("/").pop().replace(/\.json$/, "");
  const target = sites.length > 1 ? join(OUT_DIR, name) : OUT_DIR;

  const { files, assets } = buildProjectFiles(site, bundle);

  for (const [rel, content] of Object.entries(files)) {
    const file = join(target, rel);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
    totalFiles += 1;
  }
  for (const [rel, b64] of Object.entries(assets)) {
    const file = join(target, rel);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, Buffer.from(b64, "base64"));
    totalFiles += 1;
  }

  // A note explaining what the example is — NOT in the downloaded zip, only here.
  writeFileSync(
    join(target, "ORNEK.md"),
    [
      `# ${site.meta.title} — example output`,
      "",
      "This folder was not written by hand. Every time `node scripts/build-example.mjs`",
      `runs, it is produced again from \`${path}\`; it is exactly the zip`,
      "Kiln's \"Download project\" button produces.",
      "",
      "It is not kept in the repo, so it does not go stale. Don't edit it: the",
      "next run will lose your changes.",
      "",
    ].join("\n"),
  );
  console.log(`  · ${name} → ${target.replace(ROOT + "/", "")}`);
}

console.log(
  `[example] ${sites.length} examples, ${totalFiles} files · ${OUT_DIR.replace(ROOT + "/", "")}`,
);
