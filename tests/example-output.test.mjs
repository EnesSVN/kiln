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

test("M91: depo kökü, üstü ve diskin kökü silinmiyor", () => {
  assert.ok(deleteBlocker(ROOT, ROOT));
  assert.ok(deleteBlocker(join(ROOT, "."), ROOT));
  assert.ok(deleteBlocker(join(ROOT, ".."), ROOT));
  assert.ok(deleteBlocker(parse(ROOT).root, ROOT));
});

test("M91: depodaki başka klasörler ve dolu yabancı klasör silinmiyor", () => {
  assert.ok(deleteBlocker(join(ROOT, "lib"), ROOT));
  const externalized = mkdtempSync(join(tmpdir(), "kiln-example-"));
  try {
    writeFileSync(join(externalized, "onemli.txt"), "x");
    assert.ok(deleteBlocker(externalized, ROOT), "dolu ve işaretsiz");
    writeFileSync(join(externalized, MARKUP_CHARS), "");
    assert.equal(deleteBlocker(externalized, ROOT), null, "betiğin eski çıktısı");
    const empty = join(externalized, "bos");
    mkdirSync(empty);
    assert.equal(deleteBlocker(empty, ROOT), null, "boş klasör");
    assert.equal(deleteBlocker(join(externalized, "yok"), ROOT), null, "olmayan klasör");
  } finally {
    rmSync(externalized, { recursive: true, force: true });
  }
});

test("M91: depodaki dist/ altı her zaman silinebilir", () => {
  assert.equal(deleteBlocker(join(ROOT, "dist", "example"), ROOT), null);
  assert.equal(deleteBlocker(join(ROOT, "dist", "a", "b"), ROOT), null);
});

test("M44: 'use client' yalnızca Carousel'de ve kurallar bunu söylüyor", async () => {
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
