import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fallbackList, fallbackStack, SYSTEM_STACK } from "../lib/font-catalog.mjs";

/**
 * İndirilen sitede kalan küçük açıklar (adım 26): bağlantı adresi,
 * yazı metninde ayraçlı adres ve uzun metin, olmayan takvim günü,
 * site haritasında build tarihi, prototipten gelen font adı.
 */
const { parseInline, safeHref } = await import("../.test-build/lib/rich-text.js");
const { takvimdeVarMi } = await import("../.test-build/lib/schema.js");

test("M51: ters bölü ya da sekme taşıyan site içi adres başka siteye gidemiyor", () => {
  for (const kotu of ["/\\evil.com", "/\t/evil.com", "/\n/evil.com", "https://x.dev/a\\b"]) {
    assert.equal(safeHref(kotu), null, JSON.stringify(kotu));
  }
  assert.equal(safeHref("/hakkinda"), "/hakkinda");
});

test("M51: ayraç taşıyan adres kesilmiyor", () => {
  assert.deepEqual(parseInline("[Kiln](https://tr.wikipedia.org/wiki/Kiln_(fırın)) bak"), [
    { type: "link", href: "https://tr.wikipedia.org/wiki/Kiln_(fırın)", children: [{ type: "text", text: "Kiln" }] },
    { type: "text", text: " bak" },
  ]);
});

test("M51: uzun düz metin tek parça ve hızlı", () => {
  const uzun = "a".repeat(200_000) + " [x](/y)";
  const bas = performance.now();
  const sonuc = parseInline(uzun);
  assert.ok(performance.now() - bas < 500, "200 bin harf yarım saniyeyi geçmemeli");
  assert.equal(sonuc.length, 2);
  assert.equal(sonuc[0].text.length, 200_001);
});

test("M40: takvimde olmayan gün kabul edilmiyor", () => {
  for (const kotu of ["2026-02-31", "2026-04-31", "2025-02-29", "2026-00-10"]) {
    assert.equal(takvimdeVarMi(kotu), false, kotu);
  }
  for (const iyi of ["2024-02-29", "2026-12-31", "2026-01-01"]) assert.equal(takvimdeVarMi(iyi), true, iyi);
});

test("M40: site haritası yazı olmayan sayfaya build tarihi yazmıyor", () => {
  for (const yol of ["template/app/sitemap.ts.tpl", "template/astro/src/pages/sitemap.xml.ts.tpl"]) {
    const metin = readFileSync(new URL(`../${yol}`, import.meta.url), "utf8");
    assert.doesNotMatch(metin, /new Date\(\)/, yol);
    assert.match(metin, /page\.post \?/, yol);
  }
});

test("M48: prototipten gelen ad katalog fontu sanılmıyor", () => {
  for (const ad of ["constructor", "toString", "__proto__"]) {
    assert.equal(fallbackStack(ad), SYSTEM_STACK, ad);
    assert.ok(Array.isArray(fallbackList(ad)), ad);
  }
});

// --- Adım 26b: adresler, ikon, 404 -----------------------------------------

const { slugUret, slugKes } = await import("../lib/pages-core.mjs");
const { slugify, kisaAd, buildProjectFiles } = await import("../lib/export-core.mjs");
const bundle = await import("../generated/files.mjs");
const kepenk = JSON.parse(readFileSync(new URL("../data/demos/kepenk.json", import.meta.url), "utf8"));

test("M42: büyük Türkçe harf ve aksan adresten düşmüyor; dört yer aynı kuralı kullanıyor", () => {
  const ornekler = {
    "ÇAĞ Yapı": "cag-yapi",
    "Café Noir": "cafe-noir",
    "İstanbul Kepenk": "istanbul-kepenk",
    "ŞÖĞÜ Işık": "sogu-isik",
    "Hakkımızda": "hakkimizda",
  };
  for (const [girdi, beklenen] of Object.entries(ornekler)) {
    assert.equal(slugUret(girdi), beklenen, girdi);
    assert.equal(slugify(girdi), beklenen, girdi);
  }
  assert.equal(slugify("🎉"), "site");
  assert.equal(slugKes("a".repeat(50) + " b", 40), "a".repeat(40));
  // Editördeki çapa alanı ve JSON dosya adı da bu çekirdeği kullanıyor.
  for (const dosya of ["puck/fields/AnchorField.tsx", "app/edit/edit-utils.ts"]) {
    assert.match(readFileSync(new URL(`../${dosya}`, import.meta.url), "utf8"), /from "@\/lib\/pages-core\.mjs"/, dosya);
  }
});

test("M56: kısa ad yalın tireden bölünmüyor; ikon harfi sitenin dilinde büyük", () => {
  assert.equal(kisaAd("Ali-Usta Kebap"), "Ali-Usta Kebap");
  assert.equal(kisaAd("Kepenk | Atölye"), "Kepenk");
  assert.equal(kisaAd("Kiln — Studio"), "Kiln");
  assert.equal(kisaAd("Bir - İki"), "Bir");

  const site = structuredClone(kepenk);
  site.meta.title = "istanbul fırını";
  site.meta.lang = "tr";
  const { files } = buildProjectFiles(site, bundle);
  assert.match(files["app/apple-icon.tsx"], /\{"İ"\}/);
  assert.match(files["app/icon.svg"], />İ<\/text>/);
  const tek = buildProjectFiles({ ...site, meta: { ...site.meta, title: "🎉 Parti" } }, bundle).files["app/icon.svg"];
  assert.match(tek, />🎉<\/text>/);
});

test("M60: Next'te dokunma ikonu PNG çizen rota; manifest var olan adresi gösteriyor", () => {
  const { files } = buildProjectFiles(kepenk, bundle);
  assert.equal(files["app/apple-icon.svg"], undefined);
  assert.match(files["app/apple-icon.tsx"], /ImageResponse/);
  assert.match(files["app/manifest.ts"], /src: "\/apple-icon", sizes: "180x180", type: "image\/png"/);
});

test("M69: iki çıktıda da sitenin dilinde, menülü 404 sayfası var", () => {
  const next = buildProjectFiles(kepenk, bundle).files;
  assert.match(next["app/not-found.tsx"], /notFoundChrome/);
  assert.match(next["app/not-found.tsx"], /Sayfa bulunamadı/);
  const astro = buildProjectFiles(kepenk, bundle, { hedef: "astro" }).files;
  assert.match(astro["src/pages/404.astro"], /noindex: true/);
  assert.match(astro["src/content.ts"], /export function notFoundChrome/);
  // 404'ün kalıcı adresi yok: canonical isteğe bağlı.
  assert.match(astro["src/layouts/Layout.astro"], /\{seo\.canonical && <link rel="canonical"/);
});

// --- Adım 26c: SEO etiketleri ve görsel kapsamı -----------------------------

const { externalizeImages } = await import("../lib/export-core.mjs");
const importCore = await import("../.test-build/lib/import-core.js");
const mimarlik = JSON.parse(readFileSync(new URL("../data/demos/mimarlik.json", import.meta.url), "utf8"));
const PNG = "data:image/png;base64,iVBORw0KGgo=";

test("M49: sayfanın paylaşım görseli zip'e dosya olarak çıkıyor ve geri gömülüyor", () => {
  const site = structuredClone(mimarlik);
  site.pages[1].ogImage = PNG;
  const { site: cikan, assets } = externalizeImages(site);
  const yol = cikan.pages[1].ogImage;
  assert.match(yol, /^\/images\/gorsel-[0-9a-f]+\.png$/);
  assert.ok(assets[`public${yol}`]);
  assert.doesNotMatch(JSON.stringify(cikan), /data:image/);

  const { site: geri, gomulen, eksik } = importCore.gorselleriGom(cikan, new Map([[yol, assets[`public${yol}`]]]));
  assert.equal(geri.pages[1].ogImage, PNG);
  assert.equal(gomulen, 1);
  assert.deepEqual(eksik, []);
});

test("M49: görsel alanı olmayan '/images/' bağlantısı görsele çevrilmiyor", () => {
  const site = structuredClone(mimarlik);
  site.pages[0].nodes.push({ id: "c", type: "CTA", props: { primary: { label: "Broşür", href: "/images/brosur.pdf" } } });
  const { site: geri, eksik } = importCore.gorselleriGom(site, new Map());
  assert.equal(geri.pages[0].nodes.at(-1).props.primary.href, "/images/brosur.pdf");
  assert.ok(!eksik.includes("/images/brosur.pdf"));
});

test("M49: alt anahtarı hiç olmayan görsel de dışa aktarmayı durduruyor; küçük sürümler sayılmıyor", () => {
  const site = structuredClone(kepenk);
  const hero = site.pages[0].nodes.find((n) => n.props?.image?.src);
  assert.ok(hero, "demoda görselli blok olmalı");
  hero.props.image = { src: "/demo/x.svg", alt: "Kutu", sources: [{ w: 400, src: "/demo/x-400.svg" }] };
  assert.doesNotThrow(() => buildProjectFiles(site, bundle));
  hero.props.image = { src: "/demo/x.svg" };
  assert.throws(() => buildProjectFiles(site, bundle), /alt metni boş/);
});

test("M41: Next ve Astro aynı paylaşım etiketlerini basıyor", () => {
  const next = buildProjectFiles(mimarlik, bundle).files;
  assert.match(next["app/content.ts"], /url: pagePath\(page\),\n\s+siteName: data\.meta\.title/);
  assert.match(next["app/content.ts"], /images: \[\{ url: image, alt: title \}\]/);
  assert.match(next["app/[slug]/opengraph-image.tsx"], /generateImageMetadata/);
  assert.doesNotMatch(next["app/[slug]/opengraph-image.tsx"], /export const alt/);
  const astro = buildProjectFiles(mimarlik, bundle, { hedef: "astro" }).files;
  assert.match(astro["src/layouts/Layout.astro"], /og:image:alt/);
  // JSON-LD görseli paylaşım görseliyle aynı sırayla seçiliyor.
  for (const f of [next["app/content.ts"], astro["src/content.ts"]]) {
    const jsonLd = f.slice(f.indexOf("export function blogPostingJsonLd"));
    assert.match(jsonLd.slice(0, jsonLd.indexOf("\n}\n")), /const image = page\.ogImage\?\.trim\(\) \|\| paylasilacakKapak\(page\)/);
  }
});

test("M92: Astro ayarı vite import etmiyor, .env dosyalarını kendisi okuyor", async () => {
  const { mkdtempSync, writeFileSync: yaz, rmSync: sil } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join: birlestir } = await import("node:path");
  const { buildProjectFiles } = await import("../lib/export-core.mjs");
  const bundle = await import("../generated/files.mjs");
  const kepenk = JSON.parse(readFileSync("data/demos/kepenk.json", "utf8"));
  const ayar = buildProjectFiles(kepenk, bundle, { hedef: "astro" }).files["astro.config.mjs"];
  assert.doesNotMatch(ayar, /from "vite"/);
  assert.doesNotMatch(ayar, /loadEnv/);

  // Fonksiyonun kendisini geçici bir klasörde çalıştır.
  const kaynak = ayar.slice(ayar.indexOf("function envDosyasindan"), ayar.indexOf("\n}\n", ayar.indexOf("function envDosyasindan")) + 2);
  const { readFileSync: oku } = await import("node:fs");
  const envDosyasindan = new Function("readFileSync", `${kaynak}; return envDosyasindan;`)(oku);
  const klasor = mkdtempSync(birlestir(tmpdir(), "kiln-env-"));
  const eskiKlasor = process.cwd();
  const eskiArg = process.argv;
  try {
    process.chdir(klasor);
    assert.equal(envDosyasindan("SITE_URL"), undefined);
    yaz(".env", 'SITE_URL="https://genel.dev"\nBASKA=1\n');
    assert.equal(envDosyasindan("SITE_URL"), "https://genel.dev");
    yaz(".env.development", "export SITE_URL = https://gelistirme.dev\n");
    process.argv = ["node", "astro", "build"];
    assert.equal(envDosyasindan("SITE_URL"), "https://genel.dev", "build geliştirme dosyasını okumamalı");
    process.argv = ["node", "astro", "dev"];
    assert.equal(envDosyasindan("SITE_URL"), "https://gelistirme.dev");
    yaz(".env.local", "SITE_URL='https://yerel.dev'\n");
    assert.equal(envDosyasindan("SITE_URL"), "https://gelistirme.dev", ".env.development, .env.local'dan özel");
    process.argv = ["node", "astro", "build"];
    assert.equal(envDosyasindan("SITE_URL"), "https://yerel.dev");
  } finally {
    process.argv = eskiArg;
    process.chdir(eskiKlasor);
    sil(klasor, { recursive: true, force: true });
  }
});

test("M90 (D24): dışa aktarma kodu editör açılışında yüklenmiyor", async () => {
  const oku = (yol) => readFileSync(new URL(`../${yol}`, import.meta.url), "utf8");
  // Editörde statik olarak yalnızca tip alınabilir; zip kodu indirmede gelir.
  const statik = /^import\s+(?!type\b)[^;]*from\s+["'](@\/lib\/export|@\/lib\/export-core\.mjs|@\/generated\/files)["']/m;
  for (const yol of [
    "app/edit/hooks/useDownloads.ts",
    "app/edit/MetaPanel.tsx",
    "app/edit/Toolbar.tsx",
  ]) {
    assert.doesNotMatch(oku(yol), statik, yol);
  }
  assert.match(oku("app/edit/hooks/useDownloads.ts"), /await import\(["']@\/lib\/export["']\)/);
  // Adres kuralı tek yerde: export-core aynı fonksiyonu dışarı veriyor.
  const { siteAdresi: a } = await import("../lib/site-adresi.mjs");
  const { siteAdresi: b } = await import("../lib/export-core.mjs");
  assert.equal(a, b);
});
