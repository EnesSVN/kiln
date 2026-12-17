import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { HEDEFLER, buildProjectFiles } from "../lib/export-core.mjs";
import { FONT_CATALOG } from "../lib/font-catalog.mjs";
import * as bundle from "../generated/files.mjs";
import { shippedLib } from "../scripts/shipped-files.mjs";
import { yorumBirimleri, yorumTuru } from "../scripts/yorumlar.mjs";

/**
 * Astro çıktısı: dosya listesi, paketler, adalar, yazı tipleri ve diller.
 * Gerçek derleme ve HTML denetimi `verify-export.mjs --astro`'da.
 */

const oku = (yol) => JSON.parse(readFileSync(new URL(yol, import.meta.url), "utf8"));
const astro = (site) => buildProjectFiles(site, bundle, { hedef: "astro" });

const kepenk = oku("../data/demos/kepenk.json");
const bahce = oku("../data/demos/bahce.json");
const mimarlik = oku("../data/demos/mimarlik.json");
const landing = oku("../data/landing.json");
const fikstur = oku("./fixtures/ozel-blok.json");

test("çıktı türleri: next ve astro, bilinmeyen tür anlaşılır hatayla durur", () => {
  assert.deepEqual(HEDEFLER, ["next", "astro"]);
  assert.throws(() => buildProjectFiles(kepenk, bundle, { hedef: "vue" }), /bilinmeyen çıktı türü: vue/);
  // Seçenek verilmezse eskisi gibi Next.
  assert.ok(buildProjectFiles(kepenk, bundle).files["next.config.mjs"]);
});

test("astro iskeleti: Next dosyası yok, Astro dosyaları yerinde", () => {
  const { files } = astro(kepenk);
  for (const f of [
    "astro.config.mjs",
    "tsconfig.json",
    "package.json",
    ".env.example",
    ".gitignore",
    "README.md",
    "src/content.ts",
    "src/layouts/Layout.astro",
    "src/components/Blocks.astro",
    "src/pages/index.astro",
    "src/pages/sitemap.xml.ts",
    "src/pages/robots.txt.ts",
    "src/pages/manifest.webmanifest.ts",
    "src/styles/globals.css",
    "src/styles/tokens.css",
    "content/site.json",
    "public/favicon.svg",
  ]) {
    assert.ok(files[f], `${f} çıktıda yok`);
  }
  for (const f of Object.keys(files)) {
    assert.ok(!f.startsWith("app/"), `${f}: Astro çıktısında app/ olmamalı`);
    assert.ok(!f.endsWith(".tpl"), `${f}: şablon uzantısı kalmış`);
    assert.doesNotMatch(files[f], /\{\{\w+\}\}/, `${f}: doldurulmamış yer tutucu`);
    assert.doesNotMatch(files[f], /from ["']next(\/|["'])/, `${f}: next import ediyor`);
  }
  assert.ok(!files["next.config.mjs"]);
  assert.ok(!files["lib/render.tsx"], "render.tsx yalnızca Next'te");
});

test("astro lib listesi: blokların ve şablonların istediği kadar", () => {
  assert.deepEqual(bundle.SHIPPED_LIB_ASTRO, shippedLib(undefined, "astro"));
  assert.ok(!bundle.SHIPPED_LIB_ASTRO.includes("lib/render.tsx"));
  assert.ok(bundle.SHIPPED_LIB_ASTRO.includes("lib/posts.ts"), "sayfalar yazı listesini kullanıyor");
  const { files } = astro(kepenk);
  for (const f of bundle.SHIPPED_LIB_ASTRO) assert.ok(files[f], `${f} çıktıda yok`);
  const { SHIPPED_LIB_ASTRO, ...eski } = bundle;
  assert.throws(() => buildProjectFiles(kepenk, eski, { hedef: "astro" }));
});

test("paketler: next yok, astro ve tailwind vite eklentisi var, sürümler sabit", () => {
  const pkg = JSON.parse(astro(kepenk).files["package.json"]);
  assert.equal(pkg.type, "module");
  assert.deepEqual(pkg.scripts, { dev: "astro dev", build: "astro build", preview: "astro preview" });
  assert.ok(!pkg.dependencies.next);
  for (const p of ["astro", "@astrojs/react", "@tailwindcss/vite", "react", "react-dom", "tailwindcss"]) {
    assert.match(pkg.dependencies[p] ?? "", /^\^\d/, `${p} sürümü yok`);
  }
  // Tailwind'in vite eklentisi tailwind'le aynı sürümde olmalı.
  assert.equal(pkg.dependencies["@tailwindcss/vite"], pkg.dependencies.tailwindcss);
  assert.ok(pkg.devDependencies.typescript);
});

test("çok sayfa: [slug] rotası yalnızca alt sayfa varsa", () => {
  assert.ok(!astro(kepenk).files["src/pages/[slug].astro"]);
  const { files } = astro(mimarlik);
  assert.match(files["src/pages/[slug].astro"], /getStaticPaths/);
  const site = JSON.parse(files["content/site.json"]);
  assert.ok(site.pages.length > 1);
});

test("adalar: Carousel yalnızca kullanılıyorsa client:visible ile çiziliyor", () => {
  // Yorumlar adadan söz ediyor; bakılan, ön maddeden sonraki şablon gövdesi
  // ve import satırları.
  const govde = (src) => src.slice(src.indexOf("---", 3) + 3);
  const sade = astro(kepenk).files["src/components/Blocks.astro"];
  assert.doesNotMatch(govde(sade), /client:/);
  assert.doesNotMatch(sade, /import \{ Carousel \}/);
  const galeri = astro(bahce).files["src/components/Blocks.astro"];
  assert.match(galeri, /import \{ Carousel \} from "@\/blocks\/Carousel\/Carousel";/);
  assert.match(galeri, /n\.type === "Carousel"\) return <Carousel [^\n]*client:visible \/>/);
});

test("yazı tipleri: Astro fonts API, latin-ext ve ağırlık aralığı", () => {
  const { files } = astro(kepenk);
  const config = files["astro.config.mjs"];
  assert.match(config, /fontProviders\.google\(\)/);
  const altKume = [...config.matchAll(/subsets: (\[[^\]]*\])/g)].map((m) => m[1]);
  assert.ok(altKume.length > 0);
  for (const a of altKume) assert.equal(a, '["latin", "latin-ext"]');
  // Ağırlık vermezsen Astro yalnızca 400'ü indiriyor; kalın başlıklar sahte kalın olur.
  const agirliklar = [...config.matchAll(/weights: \["([^"]+)"\]/g)].map((m) => m[1]);
  assert.equal(agirliklar.length, altKume.length);
  for (const w of agirliklar) assert.match(w, /^\d{3,4} \d{3,4}$/);
  assert.match(files["src/layouts/Layout.astro"], /<Font cssVariable="--font-heading"/);
  // Katalogdaki her yazı tipinin aralığı var.
  for (const [ad, f] of Object.entries(FONT_CATALOG)) assert.match(f.weights ?? "", /^\d+ \d+$/, ad);
});

test("kendi blokların Astro çıktısında da blocks/Custom altında", () => {
  const { files } = astro(fikstur);
  for (const { name } of fikstur.custom) {
    assert.ok(files[`blocks/Custom/${name}.tsx`], `${name} yok`);
  }
  assert.match(files["blocks/index.ts"], /Custom\//);
});

test("İngilizce site: Astro dosyalarının yorumları ve README İngilizce", () => {
  const { files } = astro(landing);
  assert.match(files["README.md"], /## Running it/);
  for (const f of ["src/layouts/Layout.astro", "src/components/Blocks.astro", "src/content.ts", "astro.config.mjs"]) {
    assert.doesNotMatch(files[f], /[ğşıİçö]/, `${f} Türkçe yorum taşıyor`);
  }
  const tr = astro(kepenk).files["README.md"];
  assert.match(tr, /## Çalıştırma/);
});

test("yorum çevirisi .astro'da yalnızca ön madde yorumlarını görüyor", () => {
  assert.equal(yorumTuru("src/layouts/Layout.astro"), "astro");
  const src = `---
// ön madde yorumu
const a = 1;
---
<!-- şablon yorumu -->
<p>{a}</p>
`;
  const birimler = yorumBirimleri(src, "x.astro");
  assert.equal(birimler.length, 1);
  assert.match(birimler[0].metin, /ön madde yorumu/);
  assert.equal(src.slice(birimler[0].start, birimler[0].end), "// ön madde yorumu");
  assert.deepEqual(yorumBirimleri("<p>yalnızca şablon</p>", "y.astro"), []);
});

test("iki dilli astro: ikinci dilin sayfaları kendi klasöründe, Layout lang ve hreflang basıyor", () => {
  const iki = oku("./fixtures/iki-dil.json");
  const { files } = astro(iki);
  for (const f of ["src/pages/index.astro", "src/pages/[slug].astro", "src/pages/en/index.astro", "src/pages/en/[slug].astro"]) {
    assert.ok(files[f], `${f} yok`);
  }
  assert.match(files["src/pages/en/index.astro"], /pageBySlug\("en"\)/);
  assert.match(files["src/pages/en/[slug].astro"], /routeParams\("en"\)/);
  // Birincil dilin dosyaları tek dilli sitedekilerle aynı: dil parametresi yok.
  assert.match(files["src/pages/[slug].astro"], /routeParams\(\)/);
  assert.match(files["src/layouts/Layout.astro"], /hreflang/);
  assert.match(files["src/content.ts"], /const altLang/);
});
