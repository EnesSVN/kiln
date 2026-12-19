import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { specifiers } from "../scripts/shipped-files.mjs";

/**
 * M21: CI'ın export adımı her bloğu en az bir kez derliyor mu?
 *
 * CI yalnızca workflow'da adı geçen siteleri indirip derliyor. Bir blok
 * hiçbirinde yoksa o bloktaki gerileme CI'dan geçer. Liste blocks/index.ts
 * kayıt defterinden, derlenen siteler ci.yml'deki verify:export
 * satırlarından okunuyor.
 */
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const blocks = [...read("../blocks/index.ts").matchAll(/^import \{ (\w+) \} from "\.\//gm)].map((m) => m[1]);
const DEFAULT = "data/demos/kepenk.json"; // scripts/verify-export.mjs

function builds() {
  const lines = [...read("../.github/workflows/ci.yml").matchAll(/^\s*- run: npm run verify:export(.*)$/gm)];
  return lines.map((m) => {
    const arg = m[1].replace(/^\s*--\s*/, " ").trim().split(/\s+/).filter(Boolean);
    return { file: arg.find((a) => !a.startsWith("--")) ?? DEFAULT, astro: arg.includes("--astro") };
  });
}

function types(file) {
  const site = JSON.parse(read(`../${file}`));
  const pages = site.pages ?? [{ nodes: site.nodes ?? [] }];
  return new Set(pages.flatMap((p) => (p.nodes ?? []).map((n) => n.type)));
}

test("M21: her blok CI'da en az bir Next ve bir Astro derlemesine giriyor", () => {
  assert.ok(blocks.length > 20, "blocks/index.ts okunamadı");
  const list = builds();
  assert.ok(list.length > 0, "ci.yml'de verify:export yok");
  for (const astro of [false, true]) {
    const covered = new Set(list.filter((d) => d.astro === astro).flatMap((d) => [...types(d.file)]));
    const missing = blocks.filter((b) => !covered.has(b));
    assert.deepEqual(missing, [], `${astro ? "Astro" : "Next"} derlemesine hiç girmeyen bloklar`);
  }
});

test("M31: çıktı dosyası taraması tek tırnaklı importu sayıyor, yorumdakini saymıyor", () => {
  const sourceText = `import { a } from './a';\nimport "./yan";\n// import { b } from "./yorum";\n/* import c from "./blok" */\nexport { d } from "./d";`;
  assert.deepEqual(specifiers(sourceText), ["./a", "./yan", "./d"]);
});
