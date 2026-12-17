import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import test from "node:test";
import { buildProjectFiles, collectLocalAssets, collectRespClasses, siteAdresi } from "../lib/export-core.mjs";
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
  "demos/mimarlik (çok sayfa)": oku("../data/demos/mimarlik.json"),
  "iki dil (tr + en)": oku("./fixtures/iki-dil.json"),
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

test("M8: ayrılmış ya da tekrarlanan sayfa adresiyle export durur", () => {
  for (const slug of ["index", "404"]) {
    const site = JSON.parse(JSON.stringify(ORNEKLER["landing (en)"]));
    site.pages.push({ slug, title: "x", nodes: [] });
    assert.throws(() => buildProjectFiles(site, bundle, { hedef: "astro" }), /sayfa adresleri kullanılamaz/);
  }
  const iki = JSON.parse(JSON.stringify(ORNEKLER["landing (en)"]));
  iki.pages.push({ slug: "a", title: "a", nodes: [] }, { slug: "a", title: "b", nodes: [] });
  assert.throws(() => buildProjectFiles(iki, bundle), /pageSlugTaken/);
});

test("geri getirilemeyen görsel başvurusuyla export durur", () => {
  const site = JSON.parse(JSON.stringify(ORNEKLER["landing (en)"]));
  const gorselli = site.pages[0].nodes.find((n) => JSON.stringify(n.props).includes('"src"'));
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

/** Tek sayfalık örnek: yalnızca kepenk'in ana sayfası, gerekirse sayfa eklenerek. */
const kopya = (ad) => JSON.parse(JSON.stringify(ORNEKLER[ad]));

test("çok sayfalı site: her sayfa kendi rotası, içerik content/site.json'da", () => {
  const site = kopya("demos/mimarlik (çok sayfa)");
  const { files } = buildProjectFiles(site, bundle);
  assert.ok(files["app/[slug]/page.tsx"], "alt sayfa rotası yok");
  assert.ok(files["app/[slug]/opengraph-image.tsx"], "alt sayfaların paylaşım kartı yok");
  assert.ok(files["app/content.ts"]);
  assert.ok(!files["content/page.json"], "eski içerik dosyası yazılmamalı");
  const icerik = JSON.parse(files["content/site.json"]);
  assert.deepEqual(
    icerik.pages.map((p) => p.slug),
    ["", "studyo", "surec", "yazilar", "kucuk-daire", "tadilat-ruhsati", "dogal-isik", "iletisim", "kvkk"],
  );
  // README sayfaları adresleriyle listeliyor; yazılar tarihleriyle.
  assert.match(files["README.md"], /`\/studyo`/);
  assert.match(files["README.md"], /`\/kucuk-daire` \(blog yazısı, 2026-11-18\)/);
  assert.match(files["README.md"], /Blog yazısı, `post: \{ "date"/);
  // Blog blokları ve yazı yardımcıları çıktıda.
  for (const f of ["blocks/Blog/BlogList.tsx", "blocks/Blog/PostHeader.tsx", "blocks/Blog/Article.tsx", "lib/posts.ts", "lib/rich-text.ts"]) {
    assert.ok(files[f], f);
  }
});

test("tek sayfalı sitede [slug] rotası üretilmiyor", () => {
  const { files } = buildProjectFiles(kopya("demos/kepenk"), bundle);
  assert.ok(!files["app/[slug]/page.tsx"]);
  assert.ok(!files["app/[slug]/opengraph-image.tsx"]);
  assert.ok(files["app/og-card.tsx"], "kart tasarımı ana sayfanın kartı için de gerekli");
  assert.ok(files["content/site.json"]);
  assert.ok(!files["README.md"].includes("[slug]"));
  assert.ok(!files["README.md"].includes("Blog yazısı"), "yazısı olmayan sitede blog notu yok");
});

test("M27: README'nin sayfa ekleme talimatı yalnızca rotası olan projede", () => {
  const ingilizce = (site) => ({ ...site, meta: { ...site.meta, lang: "en" } });
  for (const hedef of ["next", "astro"]) {
    const tek = buildProjectFiles(kopya("demos/kepenk"), bundle, { hedef }).files["README.md"];
    assert.doesNotMatch(tek, /listeye bir kayıt daha yazın/, `${hedef}: tek sayfada 404'e götüren talimat yok`);
    assert.match(tek, /tek sayfa olarak indirildi/);
    assert.match(tek, /Kiln'de\s+içe aktarın/);

    const tekEn = buildProjectFiles(ingilizce(kopya("demos/kepenk")), bundle, { hedef }).files["README.md"];
    assert.doesNotMatch(tekEn, /add another entry to the list/);
    assert.match(tekEn, /downloaded with a single page/);
    const bolum = tekEn.slice(tekEn.indexOf("## Changing the content"), tekEn.indexOf("## Changing the colors"));
    assert.doesNotMatch(bolum, /[çğıöşüÇĞİÖŞÜ]/, "İngilizce notta Türkçe harf yok");

    const cok = buildProjectFiles(kopya("demos/mimarlik (çok sayfa)"), bundle, { hedef }).files["README.md"];
    assert.match(cok, /listeye bir kayıt daha yazın/, `${hedef}: çok sayfada talimat duruyor`);
    assert.doesNotMatch(cok, /tek sayfa olarak indirildi/);
    for (const r of [tek, tekEn, cok]) assert.doesNotMatch(r, /\{\{addPageNote\}\}/);
  }
});

test("sayfanın paylaşım görseli yerel dosyaysa zip'e taşınıyor", () => {
  const site = kopya("demos/mimarlik (çok sayfa)");
  site.pages[1].ogImage = "/demo/mimari-1.svg";
  assert.ok(collectLocalAssets(site).includes("/demo/mimari-1.svg"));
});

test("eski tek sayfalık site (sürüm 1) aynı projeyi üretiyor", () => {
  const yeni = kopya("demos/kepenk");
  const { pages, ...ust } = yeni;
  const eski = { ...ust, version: 1, nodes: pages[0].nodes };
  const a = buildProjectFiles(yeni, bundle).files;
  const b = buildProjectFiles(eski, bundle).files;
  assert.deepEqual(Object.keys(b).sort(), Object.keys(a).sort());
  assert.equal(b["content/site.json"], a["content/site.json"]);
});

test("boş bir sayfa export'u adıyla durduruyor", () => {
  const site = kopya("demos/mimarlik (çok sayfa)");
  site.pages[2].nodes = [];
  assert.throws(() => buildProjectFiles(site, bundle), /\/surec/);
});

test("alt sayfalardaki bloklar da çıktıya giriyor", () => {
  const site = kopya("demos/kepenk");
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
  Özel karakterli site: başlıkta tırnak, ters tırnak, ters bölü, ${…} ve
  </script>; açıklamada satır sonu ve U+2028. Üretilen TS dosyaları derleyici
  gözünde sözdizimi hatasız olmalı ve değerler olduğu gibi taşınmalı (M1, M22).
*/
test("özel karakterli başlık ve açıklama üretilen Next kodunu kırmıyor (M1)", async () => {
  const ts = (await import("typescript")).default;
  const site = oku("./fixtures/ozel-karakter.json");
  const { files } = buildProjectFiles(site, bundle);
  const yollar = ["app/layout.tsx", "app/manifest.ts", "app/og-card.tsx", "app/opengraph-image.tsx"];
  for (const yol of yollar) {
    assert.ok(files[yol], `${yol} üretilmedi`);
    const sonuc = ts.transpileModule(files[yol], {
      fileName: yol,
      reportDiagnostics: true,
      compilerOptions: { jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.ES2022 },
    });
    const hatalar = (sonuc.diagnostics ?? []).map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n"));
    assert.deepEqual(hatalar, [], `${yol} sözdizimi hatası`);
  }
  assert.ok(files["app/manifest.ts"].includes(`name: ${JSON.stringify(site.meta.title)}`));
  assert.ok(files["app/manifest.ts"].includes(`description: ${JSON.stringify(site.meta.description)}`));
  assert.ok(files["app/opengraph-image.tsx"].includes(`alt = ${JSON.stringify(site.meta.title)}`));
});

test("geçersiz tema rengi ve font yığını export'ta açık hatayla reddediliyor (M18, M32)", () => {
  const temel = oku("../data/demos/kepenk.json");
  const renkli = (k, v) => ({ ...temel, tokens: { ...temel.tokens, colors: { ...temel.tokens.colors, [k]: v } } });
  for (const [k, v] of [
    ["primaryFg", '#fff"/><script>alert(1)</script><x a="'],
    ["bg", "white"],
    ["primary", "red;} body{display:none"],
  ]) {
    assert.throws(() => buildProjectFiles(renkli(k, v), bundle), /tema değerleri geçersiz[\s\S]*renk/, `${k}=${v}`);
  }
  const fontlu = { ...temel, tokens: { ...temel.tokens, font: { heading: "Inter; } body { display:none", body: "inter" } } };
  assert.throws(() => buildProjectFiles(fontlu, bundle), /font heading/);
});

test("prototip adı font kataloğu sanılmıyor (M48)", () => {
  const temel = oku("../data/demos/kepenk.json");
  const site = { ...temel, tokens: { ...temel.tokens, font: { heading: "constructor", body: "toString" } } };
  const { files } = buildProjectFiles(site, bundle);
  assert.ok(!files["app/layout.tsx"].includes("undefined("), "katalog dışı ad next/font çağrısına dönüşmemeli");
  assert.match(files["app/tokens.css"], /--font-heading: constructor;/);
});

test("M11: editörde girilen yayın adresi biçimleniyor, geçersiz adres yer tutucuya düşüyor", () => {
  assert.equal(siteAdresi("ornek.com"), "https://ornek.com");
  assert.equal(siteAdresi(" https://Ornek.com/ "), "https://ornek.com");
  assert.equal(siteAdresi("http://localhost:3000"), "http://localhost:3000");
  for (const kotu of ["", "  ", undefined, "ornek", "https://ornek.com/blog", "https://ornek.com/?a=1", "javascript:alert(1)", "ftp://ornek.com", "https://a b.com"]) {
    assert.equal(siteAdresi(kotu), null, String(kotu));
  }
});

test("M11: yayın adresi Next ve Astro çıktısına, .env.example'a ve README'ye yazılıyor", () => {
  const site = oku("../data/demos/kepenk.json");
  site.meta.url = "demirkepenk.com/";
  const next = buildProjectFiles(site, bundle).files;
  assert.ok(next["app/site-url.ts"].includes('|| "https://demirkepenk.com";'));
  assert.match(next[".env.example"], /^NEXT_PUBLIC_SITE_URL=https:\/\/demirkepenk\.com$/m);
  assert.ok(next["README.md"].includes("https://demirkepenk.com"));
  const astro = buildProjectFiles(site, bundle, { hedef: "astro" }).files;
  assert.ok(astro["astro.config.mjs"].includes('|| "https://demirkepenk.com";'));
  assert.match(astro[".env.example"], /^SITE_URL=https:\/\/demirkepenk\.com$/m);

  // Adres yoksa yer tutucu.
  delete site.meta.url;
  assert.ok(buildProjectFiles(site, bundle).files["app/site-url.ts"].includes('|| "https://example.com";'));
});

test("M11 · M39: üretilen site-url.ts boş değeri yok sayıyor, geçersizde açık hata, yer tutucuda uyarı", async () => {
  const ts = (await import("typescript")).default;
  const site = oku("../data/demos/kepenk.json");
  const calistir = (url, env) => {
    site.meta.url = url;
    const kod = ts.transpileModule(buildProjectFiles(site, bundle).files["app/site-url.ts"], {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const exports = {};
    const uyarilar = [];
    const konsol = { warn: (m) => uyarilar.push(m) };
    new Function("exports", "process", "console", kod)(exports, { env }, konsol);
    return { url: exports.SITE_URL, uyarilar };
  };
  // Boş değişken derlemeyi düşürmüyor, editördeki adrese düşüyor (M39).
  assert.equal(calistir("ornek.com", { NEXT_PUBLIC_SITE_URL: "" }).url, "https://ornek.com");
  assert.equal(calistir("ornek.com", { NEXT_PUBLIC_SITE_URL: "  " }).url, "https://ornek.com");
  // Değişken editördekinden önce geliyor; şemasız yazılana https ekleniyor.
  assert.equal(calistir("ornek.com", { NEXT_PUBLIC_SITE_URL: "yeni.com/" }).url, "https://yeni.com");
  // Geçersiz değer hangi değer olduğunu söyleyerek duruyor.
  assert.throws(() => calistir("ornek.com", { NEXT_PUBLIC_SITE_URL: "a b" }), /a b/);
  // Yer tutucuyla yayın derlemesi uyarıyor, geliştirmede susuyor.
  assert.equal(calistir(undefined, { NODE_ENV: "production" }).uyarilar.length, 1);
  assert.equal(calistir(undefined, { NODE_ENV: "development" }).uyarilar.length, 0);
  assert.equal(calistir("ornek.com", { NODE_ENV: "production" }).uyarilar.length, 0);
});

test("M15: işletme adı boşken LocalBusiness basılmıyor, adla basılıyor (Next ve Astro)", async () => {
  const ts = (await import("typescript")).default;
  const site = oku("../data/demos/kepenk.json");
  // Üretilen dosyadaki localBusinessJsonLd'yi tek başına çalıştırır; data
  // olarak verilen meta kullanılıyor.
  const jsonLd = (hedef, yol, business) => {
    const kaynak = buildProjectFiles(site, bundle, { hedef }).files[yol];
    const govde = kaynak.match(/function localBusinessJsonLd\(\)[^{]*\{[\s\S]*?\n\}/)?.[0];
    assert.ok(govde, `${yol}: localBusinessJsonLd bulunamadı`);
    const kod = ts.transpileModule(govde, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
    return new Function("data", `${kod}\nreturn localBusinessJsonLd();`)({ meta: { business } });
  };
  for (const [hedef, yol] of [
    ["next", "app/layout.tsx"],
    ["astro", "src/content.ts"],
  ]) {
    assert.equal(jsonLd(hedef, yol, undefined), null, yol);
    assert.equal(jsonLd(hedef, yol, { name: "", phone: "0212 555 00 00" }), null, `${yol}: adsız`);
    assert.equal(jsonLd(hedef, yol, { name: "  ", address: "Kadıköy" }), null, `${yol}: boşluk ad`);
    const tam = jsonLd(hedef, yol, { name: "Demir Kepenk", phone: "0212 555 00 00" });
    assert.equal(tam.name, "Demir Kepenk", yol);
    assert.equal(tam.telephone, "0212 555 00 00", yol);
  }
});
