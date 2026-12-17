import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, parse } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { ISARET, silmeEngeli } from "../scripts/ornek-cikis.mjs";

/**
 * M91: build-example.mjs çıktı klasörünü koşulsuz siliyordu; "--out ."
 * deponun tamamını götürürdü. Karar fonksiyonu hiçbir şey silmiyor, test
 * de yalnızca geçici klasörlere bakıyor.
 */
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

test("M91: depo kökü, üstü ve diskin kökü silinmiyor", () => {
  assert.ok(silmeEngeli(ROOT, ROOT));
  assert.ok(silmeEngeli(join(ROOT, "."), ROOT));
  assert.ok(silmeEngeli(join(ROOT, ".."), ROOT));
  assert.ok(silmeEngeli(parse(ROOT).root, ROOT));
});

test("M91: depodaki başka klasörler ve dolu yabancı klasör silinmiyor", () => {
  assert.ok(silmeEngeli(join(ROOT, "lib"), ROOT));
  const disari = mkdtempSync(join(tmpdir(), "kiln-ornek-"));
  try {
    writeFileSync(join(disari, "onemli.txt"), "x");
    assert.ok(silmeEngeli(disari, ROOT), "dolu ve işaretsiz");
    writeFileSync(join(disari, ISARET), "");
    assert.equal(silmeEngeli(disari, ROOT), null, "betiğin eski çıktısı");
    const bos = join(disari, "bos");
    mkdirSync(bos);
    assert.equal(silmeEngeli(bos, ROOT), null, "boş klasör");
    assert.equal(silmeEngeli(join(disari, "yok"), ROOT), null, "olmayan klasör");
  } finally {
    rmSync(disari, { recursive: true, force: true });
  }
});

test("M91: depodaki dist/ altı her zaman silinebilir", () => {
  assert.equal(silmeEngeli(join(ROOT, "dist", "example"), ROOT), null);
  assert.equal(silmeEngeli(join(ROOT, "dist", "a", "b"), ROOT), null);
});

test("M44: 'use client' yalnızca Carousel'de ve kurallar bunu söylüyor", async () => {
  const { readFileSync, readdirSync, statSync } = await import("node:fs");
  const agac = (d) =>
    readdirSync(join(ROOT, d)).flatMap((ad) => {
      const y = `${d}/${ad}`;
      return statSync(join(ROOT, y)).isDirectory() ? agac(y) : [y];
    });
  const istemci = [...agac("blocks"), ...agac("template"), "lib/MobileMenu.tsx", "lib/Reveal.tsx", "lib/SplitText.tsx"]
    .filter((f) => /^\s*["']use client["']/.test(readFileSync(join(ROOT, f), "utf8")));
  assert.deepEqual(istemci, ["blocks/Carousel/Carousel.tsx"]);
  for (const belge of ["CLAUDE.md", "docs/BLOCKS.md", "template/app/layout.tsx.tpl"]) {
    assert.doesNotMatch(readFileSync(join(ROOT, belge), "utf8"), /Carousel (ve|and the) mobil(e)? men/i, belge);
  }
});
