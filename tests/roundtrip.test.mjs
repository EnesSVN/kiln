import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import test from "node:test";
import * as bundle from "../generated/files.mjs";
import { normalizeText, returnReport } from "../lib/return-report.mjs";
import { buildProjectFiles } from "../lib/export-core.mjs";
import { runRoundTrip } from "../scripts/roundtrip-core.mjs";

const importCore = await import("../.test-build/lib/import-core.js");
const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const hasTools = ["git", "unzip"].every((t) => spawnSync(t, ["--version"]).status === 0 || spawnSync(t, ["-v"]).status === 0);

/**
 * The acceptance test of the return path: download, edit by hand, import,
 * download again, merge with the README's own git commands. The build of
 * the merged project runs in scripts/verify-roundtrip.mjs; here, every
 * byte the owner wrote has to survive and the content has to pass
 * `npm run check`.
 */
for (const [name, path, target] of [
  ["a multi-page Turkish site", "../data/demos/mimarlik.json", "next"],
  ["an English site", "../data/landing.json", "next"],
  ["a bilingual site as Astro", "./fixtures/bilingual.json", "astro"],
  ["a site with a custom block", "./fixtures/custom-block.json", "next"],
  ["a site with collections", "./fixtures/collections.json", "next"],
  ["a site with collections as Astro", "./fixtures/collections.json", "astro"],
]) {
  test(`round trip keeps the owner's work: ${name}`, { skip: !hasTools && "needs git and unzip" }, async () => {
    const r = await runRoundTrip(read(path), bundle, importCore, { target });
    try {
      assert.ok(r.blockKept, `the hand edit in ${r.blockPath} was lost`);
      assert.ok(r.routeKept, `the added ${r.routePath} was lost`);
      assert.ok(r.deletionKept, `the deleted ${r.deleted} came back`);
      assert.ok(r.handEditKept, "the hand edit in content/site.json was lost");
      assert.ok(r.studioChangeArrived, "the studio's new content did not arrive");
      if (r.imageKept !== null) assert.ok(r.imageKept, "the uploaded image did not travel");
      if (r.entryPath) {
        assert.ok(r.entryImported, "the entry added by hand did not come into the studio");
        assert.ok(r.entryKept, "the entry added by hand was lost");
      }
      if (r.postPath) {
        assert.ok(r.postImported, "the blog post added by hand did not come into the studio");
        assert.ok(r.postKept, "the blog post added by hand was lost");
      }
      assert.equal(r.check.code, 0, r.check.out);
      assert.match(r.log, /Merge branch 'export'/);
      assert.equal(r.status, "", "the merge left uncommitted changes");

      const status = Object.fromEntries(r.report.entries.map((e) => [e.path, e.status]));
      assert.equal(status["content/site.json"], "read");
      assert.equal(status[r.blockPath], "changed");
      assert.equal(status[r.routePath], "user");
      assert.equal(status[r.deleted], "missing");
      assert.equal(status["README.md"], "same");
      if (r.entryPath) assert.equal(status[r.entryPath], "read");
      if (r.postPath) assert.equal(status[r.postPath], "read");
      const images = r.report.entries.filter((e) => e.path.startsWith("public/images/"));
      assert.ok(images.every((e) => e.status === "read"), JSON.stringify(images));
      if (r.imageKept) assert.ok(images.length, "the uploaded image is in the report");
      const others = r.report.entries.filter(
        (e) => ![r.blockPath, r.routePath, r.deleted].includes(e.path) && e.status !== "read",
      );
      assert.deepEqual(
        others.filter((e) => e.status !== "same"),
        [],
        "every untouched file reads the same as the next download",
      );
    } finally {
      rmSync(r.work, { recursive: true, force: true });
    }
  });
}

test("return report: line endings and trailing spaces are only format", () => {
  const expected = { files: { "a.ts": "x\ny\n", "b.ts": "1\n" }, assets: {} };
  const { entries, counts } = returnReport({ "a.ts": "x  \r\ny", "b.ts": "2\n", "node_modules/x/i.js": "" }, expected);
  assert.deepEqual(
    entries.map((e) => [e.path, e.status]),
    [
      ["a.ts", "format"],
      ["b.ts", "changed"],
    ],
  );
  assert.equal(counts.format, 1);
  assert.equal(normalizeText("a\r\nb  \n\n\n"), "a\nb\n");
});

test("return report: an untouched download reads the same everywhere", () => {
  const site = read("../data/demos/kepenk.json");
  const expected = buildProjectFiles(site, bundle);
  const project = {
    ...expected.files,
    ...Object.fromEntries(Object.entries(expected.assets).map(([p, b]) => [p, Buffer.from(b, "base64")])),
  };
  const { counts } = returnReport(project, expected);
  assert.equal(counts.changed + counts.user + counts.missing, 0, JSON.stringify(counts));
});
