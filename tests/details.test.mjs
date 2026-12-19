import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fallbackList, fallbackStack, SYSTEM_STACK } from "../lib/font-catalog.mjs";

/**
 * Small gaps left in the downloaded site (step 26): link address, an
 * address in parentheses and long text in post text, a calendar day that
 * does not exist, the build date in the sitemap, a font name coming from
 * the prototype.
 */
const { parseInline, safeHref } = await import("../.test-build/lib/rich-text.js");
const { isValidDate } = await import("../.test-build/lib/schema.js");

test("M51: ters bölü ya da sekme taşıyan site içi adres başka siteye gidemiyor", () => {
  for (const bad of ["/\\evil.com", "/\t/evil.com", "/\n/evil.com", "https://x.dev/a\\b"]) {
    assert.equal(safeHref(bad), null, JSON.stringify(bad));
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
  const long = "a".repeat(200_000) + " [x](/y)";
  const start = performance.now();
  const result = parseInline(long);
  assert.ok(performance.now() - start < 500, "200 bin harf yarım saniyeyi geçmemeli");
  assert.equal(result.length, 2);
  assert.equal(result[0].text.length, 200_001);
});

test("M40: takvimde olmayan gün kabul edilmiyor", () => {
  for (const bad of ["2026-02-31", "2026-04-31", "2025-02-29", "2026-00-10"]) {
    assert.equal(isValidDate(bad), false, bad);
  }
  for (const good of ["2024-02-29", "2026-12-31", "2026-01-01"]) assert.equal(isValidDate(good), true, good);
});

test("M40: site haritası yazı olmayan sayfaya build tarihi yazmıyor", () => {
  for (const path of ["template/app/sitemap.ts.tpl", "template/astro/src/pages/sitemap.xml.ts.tpl"]) {
    const text = readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
    assert.doesNotMatch(text, /new Date\(\)/, path);
    assert.match(text, /page\.post \?/, path);
  }
});

test("M48: prototipten gelen ad katalog fontu sanılmıyor", () => {
  for (const name of ["constructor", "toString", "__proto__"]) {
    assert.equal(fallbackStack(name), SYSTEM_STACK, name);
    assert.ok(Array.isArray(fallbackList(name)), name);
  }
});

// --- Step 26b: addresses, icon, 404 -------------------------------------------

const { makeSlug, truncateSlug } = await import("../lib/pages-core.mjs");
const { slugify, shortName, buildProjectFiles } = await import("../lib/export-core.mjs");
const bundle = await import("../generated/files.mjs");
const kepenk = JSON.parse(readFileSync(new URL("../data/demos/kepenk.json", import.meta.url), "utf8"));

test("M42: büyük Türkçe harf ve aksan adresten düşmüyor; dört yer aynı kuralı kullanıyor", () => {
  const examples = {
    "ÇAĞ Yapı": "cag-yapi",
    "Café Noir": "cafe-noir",
    "İstanbul Kepenk": "istanbul-kepenk",
    "ŞÖĞÜ Işık": "sogu-isik",
    "Hakkımızda": "hakkimizda",
  };
  for (const [input, expected] of Object.entries(examples)) {
    assert.equal(makeSlug(input), expected, input);
    assert.equal(slugify(input), expected, input);
  }
  assert.equal(slugify("🎉"), "site");
  assert.equal(truncateSlug("a".repeat(50) + " b", 40), "a".repeat(40));
  // The anchor field in the editor and the JSON file name use this core too.
  for (const file of ["puck/fields/AnchorField.tsx", "app/edit/edit-utils.ts"]) {
    assert.match(readFileSync(new URL(`../${file}`, import.meta.url), "utf8"), /from "@\/lib\/pages-core\.mjs"/, file);
  }
});

test("M56: kısa ad yalın tireden bölünmüyor; ikon harfi sitenin dilinde büyük", () => {
  assert.equal(shortName("Ali-Usta Kebap"), "Ali-Usta Kebap");
  assert.equal(shortName("Kepenk | Atölye"), "Kepenk");
  assert.equal(shortName("Kiln — Studio"), "Kiln");
  assert.equal(shortName("Bir - İki"), "Bir");

  const site = structuredClone(kepenk);
  site.meta.title = "istanbul fırını";
  site.meta.lang = "tr";
  const { files } = buildProjectFiles(site, bundle);
  assert.match(files["app/apple-icon.tsx"], /\{"İ"\}/);
  assert.match(files["app/icon.svg"], />İ<\/text>/);
  const singleLine = buildProjectFiles({ ...site, meta: { ...site.meta, title: "🎉 Parti" } }, bundle).files["app/icon.svg"];
  assert.match(singleLine, />🎉<\/text>/);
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
  const astro = buildProjectFiles(kepenk, bundle, { target: "astro" }).files;
  assert.match(astro["src/pages/404.astro"], /noindex: true/);
  assert.match(astro["src/content.ts"], /export function notFoundChrome/);
  // A 404 has no permanent address: canonical is optional.
  assert.match(astro["src/layouts/Layout.astro"], /\{seo\.canonical && <link rel="canonical"/);
});

// --- Step 26c: SEO tags and image coverage --------------------------------------

const { externalizeImages } = await import("../lib/export-core.mjs");
const importCore = await import("../.test-build/lib/import-core.js");
const mimarlik = JSON.parse(readFileSync(new URL("../data/demos/mimarlik.json", import.meta.url), "utf8"));
const PNG = "data:image/png;base64,iVBORw0KGgo=";

test("M49: sayfanın paylaşım görseli zip'e dosya olarak çıkıyor ve geri gömülüyor", () => {
  const site = structuredClone(mimarlik);
  site.pages[1].ogImage = PNG;
  const { site: externalized, assets } = externalizeImages(site);
  const path = externalized.pages[1].ogImage;
  assert.match(path, /^\/images\/gorsel-[0-9a-f]+\.png$/);
  assert.ok(assets[`public${path}`]);
  assert.doesNotMatch(JSON.stringify(externalized), /data:image/);

  const { site: back, embeddedCount, missing } = importCore.embedImages(externalized, new Map([[path, assets[`public${path}`]]]));
  assert.equal(back.pages[1].ogImage, PNG);
  assert.equal(embeddedCount, 1);
  assert.deepEqual(missing, []);
});

test("M49: görsel alanı olmayan '/images/' bağlantısı görsele çevrilmiyor", () => {
  const site = structuredClone(mimarlik);
  site.pages[0].nodes.push({ id: "c", type: "CTA", props: { primary: { label: "Broşür", href: "/images/brosur.pdf" } } });
  const { site: back, missing } = importCore.embedImages(site, new Map());
  assert.equal(back.pages[0].nodes.at(-1).props.primary.href, "/images/brosur.pdf");
  assert.ok(!missing.includes("/images/brosur.pdf"));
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
  const astro = buildProjectFiles(mimarlik, bundle, { target: "astro" }).files;
  assert.match(astro["src/layouts/Layout.astro"], /og:image:alt/);
  // The JSON-LD image is picked in the same order as the share image.
  for (const f of [next["app/content.ts"], astro["src/content.ts"]]) {
    const jsonLd = f.slice(f.indexOf("export function blogPostingJsonLd"));
    assert.match(jsonLd.slice(0, jsonLd.indexOf("\n}\n")), /const image = page\.ogImage\?\.trim\(\) \|\| shareCover\(page\)/);
  }
});

test("M92: Astro ayarı vite import etmiyor, .env dosyalarını kendisi okuyor", async () => {
  const { mkdtempSync, writeFileSync: write, rmSync: remove } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join: join } = await import("node:path");
  const { buildProjectFiles } = await import("../lib/export-core.mjs");
  const bundle = await import("../generated/files.mjs");
  const kepenk = JSON.parse(readFileSync("data/demos/kepenk.json", "utf8"));
  const config = buildProjectFiles(kepenk, bundle, { target: "astro" }).files["astro.config.mjs"];
  assert.doesNotMatch(config, /from "vite"/);
  assert.doesNotMatch(config, /loadEnv/);

  // Run the function itself in a temporary folder.
  const sourceText = config.slice(config.indexOf("function fromEnvFile"), config.indexOf("\n}\n", config.indexOf("function fromEnvFile")) + 2);
  const { readFileSync: read } = await import("node:fs");
  const fromEnvFile = new Function("readFileSync", `${sourceText}; return fromEnvFile;`)(read);
  const folder = mkdtempSync(join(tmpdir(), "kiln-env-"));
  const oldCwd = process.cwd();
  const oldArgv = process.argv;
  try {
    process.chdir(folder);
    assert.equal(fromEnvFile("SITE_URL"), undefined);
    write(".env", 'SITE_URL="https://genel.dev"\nBASKA=1\n');
    assert.equal(fromEnvFile("SITE_URL"), "https://genel.dev");
    write(".env.development", "export SITE_URL = https://gelistirme.dev\n");
    process.argv = ["node", "astro", "build"];
    assert.equal(fromEnvFile("SITE_URL"), "https://genel.dev", "build geliştirme dosyasını okumamalı");
    process.argv = ["node", "astro", "dev"];
    assert.equal(fromEnvFile("SITE_URL"), "https://gelistirme.dev");
    write(".env.local", "SITE_URL='https://yerel.dev'\n");
    assert.equal(fromEnvFile("SITE_URL"), "https://gelistirme.dev", ".env.development, .env.local'dan özel");
    process.argv = ["node", "astro", "build"];
    assert.equal(fromEnvFile("SITE_URL"), "https://yerel.dev");
  } finally {
    process.argv = oldArgv;
    process.chdir(oldCwd);
    remove(folder, { recursive: true, force: true });
  }
});

test("M90 (D24): dışa aktarma kodu editör açılışında yüklenmiyor", async () => {
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
  // In the editor only the type can be imported statically; the zip code comes with the download.
  const staticImport = /^import\s+(?!type\b)[^;]*from\s+["'](@\/lib\/export|@\/lib\/export-core\.mjs|@\/generated\/files)["']/m;
  for (const path of [
    "app/edit/hooks/useDownloads.ts",
    "app/edit/MetaPanel.tsx",
    "app/edit/Toolbar.tsx",
  ]) {
    assert.doesNotMatch(read(path), staticImport, path);
  }
  assert.match(read("app/edit/hooks/useDownloads.ts"), /await import\(["']@\/lib\/export["']\)/);
  // The address rule lives in one place: export-core passes on the same function.
  const { siteUrl: a } = await import("../lib/site-url.mjs");
  const { siteUrl: b } = await import("../lib/export-core.mjs");
  assert.equal(a, b);
});
