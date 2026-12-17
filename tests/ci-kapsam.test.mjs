import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { belirtecler } from "../scripts/shipped-files.mjs";

/**
 * M21: CI'ın export adımı her bloğu en az bir kez derliyor mu?
 *
 * CI yalnızca workflow'da adı geçen siteleri indirip derliyor. Bir blok
 * hiçbirinde yoksa o bloktaki gerileme CI'dan geçer. Liste blocks/index.ts
 * kayıt defterinden, derlenen siteler ci.yml'deki verify:export
 * satırlarından okunuyor.
 */
const oku = (yol) => readFileSync(new URL(yol, import.meta.url), "utf8");
const bloklar = [...oku("../blocks/index.ts").matchAll(/^import \{ (\w+) \} from "\.\//gm)].map((m) => m[1]);
const VARSAYILAN = "data/demos/kepenk.json"; // scripts/verify-export.mjs

function derlemeler() {
  const satirlar = [...oku("../.github/workflows/ci.yml").matchAll(/^\s*- run: npm run verify:export(.*)$/gm)];
  return satirlar.map((m) => {
    const arg = m[1].replace(/^\s*--\s*/, " ").trim().split(/\s+/).filter(Boolean);
    return { dosya: arg.find((a) => !a.startsWith("--")) ?? VARSAYILAN, astro: arg.includes("--astro") };
  });
}

function tipler(dosya) {
  const site = JSON.parse(oku(`../${dosya}`));
  const sayfalar = site.pages ?? [{ nodes: site.nodes ?? [] }];
  return new Set(sayfalar.flatMap((p) => (p.nodes ?? []).map((n) => n.type)));
}

test("M21: her blok CI'da en az bir Next ve bir Astro derlemesine giriyor", () => {
  assert.ok(bloklar.length > 20, "blocks/index.ts okunamadı");
  const liste = derlemeler();
  assert.ok(liste.length > 0, "ci.yml'de verify:export yok");
  for (const astro of [false, true]) {
    const kapsanan = new Set(liste.filter((d) => d.astro === astro).flatMap((d) => [...tipler(d.dosya)]));
    const eksik = bloklar.filter((b) => !kapsanan.has(b));
    assert.deepEqual(eksik, [], `${astro ? "Astro" : "Next"} derlemesine hiç girmeyen bloklar`);
  }
});

test("M31: çıktı dosyası taraması tek tırnaklı importu sayıyor, yorumdakini saymıyor", () => {
  const kaynak = `import { a } from './a';\nimport "./yan";\n// import { b } from "./yorum";\n/* import c from "./blok" */\nexport { d } from "./d";`;
  assert.deepEqual(belirtecler(kaynak), ["./a", "./yan", "./d"]);
});
