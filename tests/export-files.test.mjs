import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import test from "node:test";
import { buildProjectFiles, collectRespClasses } from "../lib/export-core.mjs";
import * as bundle from "../generated/files.mjs";
import { SCALE, STEPS, nearestStep } from "../lib/scale.mjs";
import { SPACE_STEPS } from "../.test-build/lib/schema.js";

/**
 * İndirilen projenin dosya listesi — anlık görüntü (snapshot).
 *
 * Bir blok, şablon ya da paylaşılan lib dosyası eklenince/çıkınca bu liste
 * değişir. Değişiklik bilerek yapıldıysa anlık görüntüyü güncelle:
 *
 *   KILN_SNAPSHOT=1 npm test
 *
 * ve farkı commit'te gözden geçir. Bilmeden değiştiyse (ör. bir lib dosyası
 * artık çıktıya gitmiyor) test burada yakalar; zip'i açıp derlemeye kadar
 * beklemek gerekmez.
 */
const SNAPSHOT = new URL("./snapshots/export-files.json", import.meta.url);
const GUNCELLE = process.env.KILN_SNAPSHOT === "1";

const oku = (yol) => JSON.parse(readFileSync(new URL(yol, import.meta.url), "utf8"));

const ORNEKLER = {
  "landing (en)": oku("../data/landing.json"),
  "landing-tr": oku("../data/landing-tr.json"),
  "demos/kepenk": oku("../data/demos/kepenk.json"),
  "demos/atolye": oku("../data/demos/atolye.json"),
};

function liste(site) {
  const { files, assets } = buildProjectFiles(site, bundle);
  return {
    files: Object.keys(files).sort(),
    assets: Object.keys(assets).sort(),
  };
}

test("dışa aktarılan dosya listesi anlık görüntüyle aynı", () => {
  const simdi = Object.fromEntries(
    Object.entries(ORNEKLER).map(([ad, site]) => [ad, liste(site)]),
  );
  if (GUNCELLE) {
    writeFileSync(SNAPSHOT, JSON.stringify(simdi, null, 2) + "\n");
    return;
  }
  const beklenen = JSON.parse(readFileSync(SNAPSHOT, "utf8"));
  assert.deepEqual(
    simdi,
    beklenen,
    "Çıktının dosya listesi değişti. Bilerek yaptıysan: KILN_SNAPSHOT=1 npm test",
  );
});

test("paylaşılan lib listesi paketten geliyor ve her dosya çıktıda", () => {
  assert.ok(bundle.SHIPPED_LIB.includes("lib/scale.mjs"));
  assert.ok(!bundle.SHIPPED_LIB.includes("lib/schema.ts"), "zod'lu şema çıktıya gitmemeli");
  assert.ok(!bundle.SHIPPED_LIB.includes("lib/tokens.ts"), "kullanılmayan dosya gitmemeli");
  const { files } = buildProjectFiles(ORNEKLER["landing (en)"], bundle);
  for (const f of bundle.SHIPPED_LIB) assert.ok(files[f], `${f} çıktıda yok`);
});

test("paket SHIPPED_LIB taşımıyorsa export anlaşılır hatayla durur", () => {
  const { SHIPPED_LIB, ...eski } = bundle;
  assert.throws(() => buildProjectFiles(ORNEKLER["landing (en)"], eski), /SHIPPED_LIB/);
});

test("ölçek tek kaynaktan: şema, responsive ve export aynı basamakları kullanıyor", () => {
  assert.deepEqual([...SPACE_STEPS], [...STEPS]);
  assert.equal(nearestStep(20), 16);
  assert.equal(nearestStep(100), 96);
  assert.equal(nearestStep(48), 48);
  const site = {
    nodes: [{ type: "X", props: { padding: { base: 20, md: 40, lg: 96 } } }],
  };
  assert.deepEqual(collectRespClasses(site, { X: [["padding", "p"]] }), [
    "lg:p-24",
    "md:p-8",
    "p-4",
  ]);
  assert.equal(SCALE[nearestStep(40)], "8");
});

test("geri getirilemeyen görsel başvurusuyla export durur", () => {
  const site = JSON.parse(JSON.stringify(ORNEKLER["landing (en)"]));
  const gorselli = site.nodes.find((n) => JSON.stringify(n.props).includes('"src"'));
  assert.ok(gorselli, "örnekte görselli blok olmalı");
  const yaz = (v) => {
    if (Array.isArray(v)) return v.forEach(yaz);
    if (!v || typeof v !== "object") return;
    if (typeof v.src === "string") v.src = "kiln-img:abc";
    Object.values(v).forEach(yaz);
  };
  yaz(gorselli.props);
  assert.throws(() => buildProjectFiles(site, bundle), /1 görsel tarayıcı deposundan/);
});
