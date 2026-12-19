import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, parse } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { MARKUP_CHARS, deleteBlocker } from "../scripts/example-output.mjs";

/**
 * M91: build-example.mjs deleted its output folder unconditionally;
 * "--out ." would take the whole repo. The decision function deletes
 * nothing, and the test looks only at temporary folders.
 */
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

test("M91: the repo root, its parent and the disk root are not deleted", () => {
  assert.ok(deleteBlocker(ROOT, ROOT));
  assert.ok(deleteBlocker(join(ROOT, "."), ROOT));
  assert.ok(deleteBlocker(join(ROOT, ".."), ROOT));
  assert.ok(deleteBlocker(parse(ROOT).root, ROOT));
});

test("M91: other folders in the repo and a non-empty unrelated folder are not deleted", () => {
  assert.ok(deleteBlocker(join(ROOT, "lib"), ROOT));
  const externalized = mkdtempSync(join(tmpdir(), "kiln-example-"));
  try {
    writeFileSync(join(externalized, "onemli.txt"), "x");
    assert.ok(deleteBlocker(externalized, ROOT), "non-empty and unmarked");
    writeFileSync(join(externalized, MARKUP_CHARS), "");
    assert.equal(deleteBlocker(externalized, ROOT), null, "the script's old output");
    const empty = join(externalized, "bos");
    mkdirSync(empty);
    assert.equal(deleteBlocker(empty, ROOT), null, "empty folder");
    assert.equal(deleteBlocker(join(externalized, "missing"), ROOT), null, "missing folder");
  } finally {
    rmSync(externalized, { recursive: true, force: true });
  }
});

test("M91: anything under the repo's dist/ can always be deleted", () => {
  assert.equal(deleteBlocker(join(ROOT, "dist", "example"), ROOT), null);
  assert.equal(deleteBlocker(join(ROOT, "dist", "a", "b"), ROOT), null);
});

test("M44: 'use client' only in Carousel, and the rules say so", async () => {
  const { readFileSync, readdirSync, statSync } = await import("node:fs");
  const tree = (d) =>
    readdirSync(join(ROOT, d)).flatMap((name) => {
      const y = `${d}/${name}`;
      return statSync(join(ROOT, y)).isDirectory() ? tree(y) : [y];
    });
  const clientFiles = [...tree("blocks"), ...tree("template"), "lib/MobileMenu.tsx", "lib/Reveal.tsx", "lib/SplitText.tsx"]
    .filter((f) => /^\s*["']use client["']/.test(readFileSync(join(ROOT, f), "utf8")));
  assert.deepEqual(clientFiles, ["blocks/Carousel/Carousel.tsx"]);
  for (const doc of ["CLAUDE.md", "docs/BLOCKS.md", "template/app/layout.tsx.tpl"]) {
    assert.doesNotMatch(readFileSync(join(ROOT, doc), "utf8"), /Carousel (ve|and the) mobil(e)? men/i, doc);
  }
});
