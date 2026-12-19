import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import test from "node:test";
import { buildProjectFiles, collectLocalAssets, collectRespClasses, siteUrl } from "../lib/export-core.mjs";
import * as bundle from "../generated/files.mjs";
import { SCALE, STEPS, nearestStep } from "../lib/scale.mjs";
import { SPACE_STEPS } from "../.test-build/lib/schema.js";

/**
 * The downloaded project's file list — a snapshot.
 *
 * When a block, template or shared lib file is added or removed, this list
 * changes. If the change is deliberate, update the snapshot:
 *
 *   KILN_SNAPSHOT=1 npm test
 *
 * and review the diff in the commit. If it changed unintentionally (e.g. a
 * lib file no longer goes into the output), the test catches it here; no
 * need to wait until the zip is unpacked and built.
 */
const SNAPSHOT = new URL("./snapshots/export-files.json", import.meta.url);
const UPDATE = process.env.KILN_SNAPSHOT === "1";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));

const EXAMPLES = {
  "landing (en)": read("../data/landing.json"),
  "landing-tr": read("../data/landing-tr.json"),
  "demos/kepenk": read("../data/demos/kepenk.json"),
  "demos/atolye": read("../data/demos/atolye.json"),
  "demos/mimarlik (çok sayfa)": read("../data/demos/mimarlik.json"),
  "iki dil (tr + en)": read("./fixtures/bilingual.json"),
};

function list(site) {
  const { files, assets } = buildProjectFiles(site, bundle);
  return {
    files: Object.keys(files).sort(),
    assets: Object.keys(assets).sort(),
  };
}

test("dışa aktarılan dosya listesi anlık görüntüyle aynı", () => {
  const now = Object.fromEntries(
    Object.entries(EXAMPLES).map(([name, site]) => [name, list(site)]),
  );
  if (UPDATE) {
    writeFileSync(SNAPSHOT, JSON.stringify(now, null, 2) + "\n");
    return;
  }
  const expected = JSON.parse(readFileSync(SNAPSHOT, "utf8"));
  assert.deepEqual(
    now,
    expected,
    "Çıktının dosya listesi değişti. Bilerek yaptıysan: KILN_SNAPSHOT=1 npm test",
  );
});

test("paylaşılan lib listesi paketten geliyor ve her dosya çıktıda", () => {
  assert.ok(bundle.SHIPPED_LIB.includes("lib/scale.mjs"));
  assert.ok(!bundle.SHIPPED_LIB.includes("lib/schema.ts"), "zod'lu şema çıktıya gitmemeli");
  assert.ok(!bundle.SHIPPED_LIB.includes("lib/tokens.ts"), "kullanılmayan dosya gitmemeli");
  const { files } = buildProjectFiles(EXAMPLES["landing (en)"], bundle);
  for (const f of bundle.SHIPPED_LIB) assert.ok(files[f], `${f} çıktıda yok`);
});

test("paket SHIPPED_LIB taşımıyorsa export anlaşılır hatayla durur", () => {
  const { SHIPPED_LIB, ...old } = bundle;
  assert.throws(() => buildProjectFiles(EXAMPLES["landing (en)"], old), /SHIPPED_LIB/);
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

test("M8: ayrılmış ya da tekrarlanan sayfa adresiyle export durur", () => {
  for (const slug of ["index", "404"]) {
    const site = JSON.parse(JSON.stringify(EXAMPLES["landing (en)"]));
    site.pages.push({ slug, title: "x", nodes: [] });
    assert.throws(() => buildProjectFiles(site, bundle, { target: "astro" }), /sayfa adresleri kullanılamaz/);
  }
  const pad2 = JSON.parse(JSON.stringify(EXAMPLES["landing (en)"]));
  pad2.pages.push({ slug: "a", title: "a", nodes: [] }, { slug: "a", title: "b", nodes: [] });
  assert.throws(() => buildProjectFiles(pad2, bundle), /pageSlugTaken/);
});

test("geri getirilemeyen görsel başvurusuyla export durur", () => {
  const site = JSON.parse(JSON.stringify(EXAMPLES["landing (en)"]));
  const withImage = site.pages[0].nodes.find((n) => JSON.stringify(n.props).includes('"src"'));
  assert.ok(withImage, "örnekte görselli blok olmalı");
  const write = (v) => {
    if (Array.isArray(v)) return v.forEach(write);
    if (!v || typeof v !== "object") return;
    if (typeof v.src === "string") v.src = "kiln-img:abc";
    Object.values(v).forEach(write);
  };
  write(withImage.props);
  assert.throws(() => buildProjectFiles(site, bundle), /1 görsel tarayıcı deposundan/);
});

/** A one-page sample: only kepenk's home page, with pages added if needed. */
const clone = (name) => JSON.parse(JSON.stringify(EXAMPLES[name]));

test("çok sayfalı site: her sayfa kendi rotası, içerik content/site.json'da", () => {
  const site = clone("demos/mimarlik (çok sayfa)");
  const { files } = buildProjectFiles(site, bundle);
  assert.ok(files["app/[slug]/page.tsx"], "alt sayfa rotası yok");
  assert.ok(files["app/[slug]/opengraph-image.tsx"], "alt sayfaların paylaşım kartı yok");
  assert.ok(files["app/content.ts"]);
  assert.ok(!files["content/page.json"], "eski içerik dosyası yazılmamalı");
  const content = JSON.parse(files["content/site.json"]);
  assert.deepEqual(
    content.pages.map((p) => p.slug),
    ["", "studyo", "surec", "yazilar", "kucuk-daire", "tadilat-ruhsati", "dogal-isik", "iletisim", "kvkk"],
  );
  // The README lists pages with their addresses; posts with their dates.
  assert.match(files["README.md"], /`\/studyo`/);
  assert.match(files["README.md"], /`\/kucuk-daire` \(blog yazısı, 2026-11-18\)/);
  assert.match(files["README.md"], /Blog yazısı, `post: \{ "date"/);
  // The blog blocks and the post helpers are in the output.
  for (const f of ["blocks/Blog/BlogList.tsx", "blocks/Blog/PostHeader.tsx", "blocks/Blog/Article.tsx", "lib/posts.ts", "lib/rich-text.ts"]) {
    assert.ok(files[f], f);
  }
});

test("tek sayfalı sitede [slug] rotası üretilmiyor", () => {
  const { files } = buildProjectFiles(clone("demos/kepenk"), bundle);
  assert.ok(!files["app/[slug]/page.tsx"]);
  assert.ok(!files["app/[slug]/opengraph-image.tsx"]);
  assert.ok(files["app/og-card.tsx"], "kart tasarımı ana sayfanın kartı için de gerekli");
  assert.ok(files["content/site.json"]);
  assert.ok(!files["README.md"].includes("[slug]"));
  assert.ok(!files["README.md"].includes("Blog yazısı"), "yazısı olmayan sitede blog notu yok");
});

test("M27: README'nin sayfa ekleme talimatı yalnızca rotası olan projede", () => {
  const toEnglish = (site) => ({ ...site, meta: { ...site.meta, lang: "en" } });
  for (const target of ["next", "astro"]) {
    const singleLine = buildProjectFiles(clone("demos/kepenk"), bundle, { target }).files["README.md"];
    assert.doesNotMatch(singleLine, /listeye bir kayıt daha yazın/, `${target}: tek sayfada 404'e götüren talimat yok`);
    assert.match(singleLine, /tek sayfa olarak indirildi/);
    assert.match(singleLine, /Kiln'de\s+içe aktarın/);

    const singleEn = buildProjectFiles(toEnglish(clone("demos/kepenk")), bundle, { target }).files["README.md"];
    assert.doesNotMatch(singleEn, /add another entry to the list/);
    assert.match(singleEn, /downloaded with a single page/);
    const section = singleEn.slice(singleEn.indexOf("## Changing the content"), singleEn.indexOf("## Changing the colors"));
    assert.doesNotMatch(section, /[çğıöşüÇĞİÖŞÜ]/, "İngilizce notta Türkçe harf yok");

    const multi = buildProjectFiles(clone("demos/mimarlik (çok sayfa)"), bundle, { target }).files["README.md"];
    assert.match(multi, /listeye bir kayıt daha yazın/, `${target}: çok sayfada talimat duruyor`);
    assert.doesNotMatch(multi, /tek sayfa olarak indirildi/);
    for (const r of [singleLine, singleEn, multi]) assert.doesNotMatch(r, /\{\{addPageNote\}\}/);
  }
});

test("sayfanın paylaşım görseli yerel dosyaysa zip'e taşınıyor", () => {
  const site = clone("demos/mimarlik (çok sayfa)");
  site.pages[1].ogImage = "/demo/mimari-1.svg";
  assert.ok(collectLocalAssets(site).includes("/demo/mimari-1.svg"));
});

test("eski tek sayfalık site (sürüm 1) aynı projeyi üretiyor", () => {
  const updated = clone("demos/kepenk");
  const { pages, ...max } = updated;
  const old = { ...max, version: 1, nodes: pages[0].nodes };
  const a = buildProjectFiles(updated, bundle).files;
  const b = buildProjectFiles(old, bundle).files;
  assert.deepEqual(Object.keys(b).sort(), Object.keys(a).sort());
  assert.equal(b["content/site.json"], a["content/site.json"]);
});

test("boş bir sayfa export'u adıyla durduruyor", () => {
  const site = clone("demos/mimarlik (çok sayfa)");
  site.pages[2].nodes = [];
  assert.throws(() => buildProjectFiles(site, bundle), /\/surec/);
});

test("alt sayfalardaki bloklar da çıktıya giriyor", () => {
  const site = clone("demos/kepenk");
  site.pages.push({
    slug: "fiyatlar",
    title: "Fiyatlar",
    nodes: [{ id: "p1", type: "PriceList", props: { title: "Fiyatlar", items: [] } }],
  });
  const { files } = buildProjectFiles(site, bundle);
  assert.ok(
    Object.keys(files).some((f) => f.startsWith("blocks/PriceList/")),
    "yalnızca alt sayfada kullanılan blok çıktıda yok",
  );
});

/*
  A site with special characters: quotes, backticks, backslashes, ${…} and
  </script> in the title; a line break and U+2028 in the description. The
  generated TS files must be free of syntax errors in the compiler's eyes
  and the values must be carried over as they are (M1, M22).
*/
test("özel karakterli başlık ve açıklama üretilen Next kodunu kırmıyor (M1)", async () => {
  const ts = (await import("typescript")).default;
  const site = read("./fixtures/custom-characters.json");
  const { files } = buildProjectFiles(site, bundle);
  const paths = ["app/layout.tsx", "app/manifest.ts", "app/og-card.tsx", "app/opengraph-image.tsx"];
  for (const path of paths) {
    assert.ok(files[path], `${path} üretilmedi`);
    const result = ts.transpileModule(files[path], {
      fileName: path,
      reportDiagnostics: true,
      compilerOptions: { jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.ES2022 },
    });
    const errors = (result.diagnostics ?? []).map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n"));
    assert.deepEqual(errors, [], `${path} sözdizimi hatası`);
  }
  assert.ok(files["app/manifest.ts"].includes(`name: ${JSON.stringify(site.meta.title)}`));
  assert.ok(files["app/manifest.ts"].includes(`description: ${JSON.stringify(site.meta.description)}`));
  assert.ok(files["app/opengraph-image.tsx"].includes(`alt = ${JSON.stringify(site.meta.title)}`));
});

test("geçersiz tema rengi ve font yığını export'ta açık hatayla reddediliyor (M18, M32)", () => {
  const base = read("../data/demos/kepenk.json");
  const withColor = (k, v) => ({ ...base, tokens: { ...base.tokens, colors: { ...base.tokens.colors, [k]: v } } });
  for (const [k, v] of [
    ["primaryFg", '#fff"/><script>alert(1)</script><x a="'],
    ["bg", "white"],
    ["primary", "red;} body{display:none"],
  ]) {
    assert.throws(() => buildProjectFiles(withColor(k, v), bundle), /tema değerleri geçersiz[\s\S]*renk/, `${k}=${v}`);
  }
  const withFont = { ...base, tokens: { ...base.tokens, font: { heading: "Inter; } body { display:none", body: "inter" } } };
  assert.throws(() => buildProjectFiles(withFont, bundle), /font heading/);
});

test("prototip adı font kataloğu sanılmıyor (M48)", () => {
  const base = read("../data/demos/kepenk.json");
  const site = { ...base, tokens: { ...base.tokens, font: { heading: "constructor", body: "toString" } } };
  const { files } = buildProjectFiles(site, bundle);
  assert.ok(!files["app/layout.tsx"].includes("undefined("), "katalog dışı ad next/font çağrısına dönüşmemeli");
  assert.match(files["app/tokens.css"], /--font-heading: constructor;/);
});

test("M11: editörde girilen yayın adresi biçimleniyor, geçersiz adres yer tutucuya düşüyor", () => {
  assert.equal(siteUrl("ornek.com"), "https://ornek.com");
  assert.equal(siteUrl(" https://Ornek.com/ "), "https://ornek.com");
  assert.equal(siteUrl("http://localhost:3000"), "http://localhost:3000");
  for (const bad of ["", "  ", undefined, "ornek", "https://ornek.com/blog", "https://ornek.com/?a=1", "javascript:alert(1)", "ftp://ornek.com", "https://a b.com"]) {
    assert.equal(siteUrl(bad), null, String(bad));
  }
});

test("M11: yayın adresi Next ve Astro çıktısına, .env.example'a ve README'ye yazılıyor", () => {
  const site = read("../data/demos/kepenk.json");
  site.meta.url = "demirkepenk.com/";
  const next = buildProjectFiles(site, bundle).files;
  assert.ok(next["app/site-url.ts"].includes('|| "https://demirkepenk.com";'));
  assert.match(next[".env.example"], /^NEXT_PUBLIC_SITE_URL=https:\/\/demirkepenk\.com$/m);
  assert.ok(next["README.md"].includes("https://demirkepenk.com"));
  const astro = buildProjectFiles(site, bundle, { target: "astro" }).files;
  assert.ok(astro["astro.config.mjs"].includes('|| "https://demirkepenk.com";'));
  assert.match(astro[".env.example"], /^SITE_URL=https:\/\/demirkepenk\.com$/m);

  // No address: a placeholder.
  delete site.meta.url;
  assert.ok(buildProjectFiles(site, bundle).files["app/site-url.ts"].includes('|| "https://example.com";'));
});

test("M11 · M39: üretilen site-url.ts boş değeri yok sayıyor, geçersizde açık hata, yer tutucuda uyarı", async () => {
  const ts = (await import("typescript")).default;
  const site = read("../data/demos/kepenk.json");
  const run = (url, env) => {
    site.meta.url = url;
    const code = ts.transpileModule(buildProjectFiles(site, bundle).files["app/site-url.ts"], {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const exports = {};
    const warnings = [];
    const logger = { warn: (m) => warnings.push(m) };
    new Function("exports", "process", "console", code)(exports, { env }, logger);
    return { url: exports.SITE_URL, warnings };
  };
  // An empty variable does not break the build; it falls back to the address in the editor (M39).
  assert.equal(run("ornek.com", { NEXT_PUBLIC_SITE_URL: "" }).url, "https://ornek.com");
  assert.equal(run("ornek.com", { NEXT_PUBLIC_SITE_URL: "  " }).url, "https://ornek.com");
  // The variable comes before the editor's; https is added to one written without a scheme.
  assert.equal(run("ornek.com", { NEXT_PUBLIC_SITE_URL: "yeni.com/" }).url, "https://yeni.com");
  // An invalid value stops, naming the value.
  assert.throws(() => run("ornek.com", { NEXT_PUBLIC_SITE_URL: "a b" }), /a b/);
  // A production build with the placeholder warns; development stays quiet.
  assert.equal(run(undefined, { NODE_ENV: "production" }).warnings.length, 1);
  assert.equal(run(undefined, { NODE_ENV: "development" }).warnings.length, 0);
  assert.equal(run("ornek.com", { NODE_ENV: "production" }).warnings.length, 0);
});

test("M15: işletme adı boşken LocalBusiness basılmıyor, adla basılıyor (Next ve Astro)", async () => {
  const ts = (await import("typescript")).default;
  const site = read("../data/demos/kepenk.json");
  // Runs localBusinessJsonLd from the generated file on its own; the meta
  // given as data is used.
  const jsonLd = (target, path, business) => {
    const sourceText = buildProjectFiles(site, bundle, { target }).files[path];
    const body = sourceText.match(/function localBusinessJsonLd\(\)[^{]*\{[\s\S]*?\n\}/)?.[0];
    assert.ok(body, `${path}: localBusinessJsonLd bulunamadı`);
    const code = ts.transpileModule(body, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
    return new Function("data", `${code}\nreturn localBusinessJsonLd();`)({ meta: { business } });
  };
  for (const [target, path] of [
    ["next", "app/layout.tsx"],
    ["astro", "src/content.ts"],
  ]) {
    assert.equal(jsonLd(target, path, undefined), null, path);
    assert.equal(jsonLd(target, path, { name: "", phone: "0212 555 00 00" }), null, `${path}: adsız`);
    assert.equal(jsonLd(target, path, { name: "  ", address: "Kadıköy" }), null, `${path}: boşluk ad`);
    const full = jsonLd(target, path, { name: "Demir Kepenk", phone: "0212 555 00 00" });
    assert.equal(full.name, "Demir Kepenk", path);
    assert.equal(full.telephone, "0212 555 00 00", path);
  }
});
