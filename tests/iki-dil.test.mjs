import assert from "node:assert/strict";
import test from "node:test";

/**
 * İki dilli site: ikinci dilin açılıp kapanması, çeviri sayfası, adres
 * kuralları, dil seçicinin bağlantıları ve şemanın denetimleri
 * (lib/pages.ts, lib/pages-core.mjs, lib/schema.ts). Asıl iddialar:
 *
 * - ikinci dilin sayfaları "en", "en/<adres>" adreslerinde; kimlikleri
 *   birincil dilden ayrı, ortak blokları kendi dilinde ortak;
 * - dil seçici çevirisi olan sayfada çeviriye, olmayanda öteki dilin ana
 *   sayfasına gidiyor;
 * - adres değişince ya da sayfa silinince çeviri bağı kopmuyor ya da temizleniyor;
 * - ikinci dil kapanınca o dilden geriye hiçbir şey kalmıyor.
 */
const { SiteSchema } = await import("../.test-build/lib/schema.js");
const page = await import("../.test-build/lib/pages.js");
const core = await import("../lib/pages-core.mjs");

const TOKENS = {
  colors: { bg: "#fff", fg: "#000", muted: "#666", primary: "#000", primaryFg: "#fff", border: "#eee" },
  font: { heading: "inter", body: "inter" },
  scale: { h1: 65, h2: 33, h3: 21, body: 17 },
  radius: 8,
  spacing: "normal",
};

const max = () => ({
  id: "ust",
  type: "HeaderMinimal",
  props: {
    brand: "Kesit",
    links: [
      { label: "Hizmetler", href: "/#hizmetler" },
      { label: "Hakkımızda", href: "/hakkimizda" },
    ],
  },
});
const alt = () => ({ id: "alt", type: "Footer", props: { links: { items: [{ label: "Ana sayfa", href: "/" }] } } });
const selector = () => ({ id: "dil", type: "LanguageSwitch", props: { align: "right", display: "names" } });

const site = () => ({
  id: "s1",
  version: 2,
  meta: { title: "Kesit", description: "Mimarlık", lang: "tr" },
  tokens: TOKENS,
  pages: [
    { slug: "", title: "Ana sayfa", nodes: [max(), { id: "sss", type: "FAQ", props: { title: "Sorular" } }, alt()] },
    { slug: "hakkimizda", title: "Hakkımızda", nodes: [max(), { id: "biz", type: "About", props: {} }, alt()] },
    { slug: "iletisim", title: "İletişim", nodes: [max(), alt()] },
  ],
});

// Sabit kimlik: her çağrıda artan sayı, tip önekiyle.
const counter = () => {
  let i = 0;
  return (type) => `${type}-${++i}`;
};
const bilingual = () => page.addSecondLang(site(), "en", { langPicker: selector(), makeId: counter() });
const find = (s, slug) => s.pages.find((p) => p.slug === slug);

test("ikinci dil açılınca o dilin ana sayfası birincilin kopyası, kimlikleri ayrı", () => {
  const s = bilingual();
  assert.equal(s.meta.altLang, "en");
  assert.deepEqual(
    s.pages.map((p) => p.slug),
    ["", "en", "hakkimizda", "iletisim"],
  );
  const en = find(s, "en");
  assert.deepEqual(
    en.nodes.map((n) => n.type),
    ["HeaderMinimal", "LanguageSwitch", "FAQ", "Footer"],
  );
  const primaryIds = new Set(find(s, "").nodes.map((n) => n.id));
  for (const n of en.nodes) assert.ok(!primaryIds.has(n.id), `${n.type} kimliği ayrı olmalı`);
  // Sayfanın kendi bölümüne ve ana sayfaya giden bağlantılar o dilin ana sayfasına.
  const menu = en.nodes[0].props.links.map((l) => l.href);
  assert.deepEqual(menu, ["/en#hizmetler", "/hakkimizda"]);
  assert.equal(en.nodes.at(-1).props.links.items[0].href, "/en");
  // Dil seçici sitenin dilindeki her sayfada, menünün altında, aynı kimlikle (ortak blok).
  for (const slug of ["", "hakkimizda", "iletisim"]) {
    const nodes = find(s, slug).nodes;
    assert.equal(nodes[1].type, "LanguageSwitch");
    assert.equal(nodes[1].id, "dil");
  }
  assert.equal(SiteSchema.safeParse(s).success, true);
});

test("ikinci dil yalnızca geçerli, farklı ve boş bir kodla açılıyor", () => {
  assert.throws(() => page.addSecondLang(site(), "tr"), /altLangInvalid/);
  assert.throws(() => page.addSecondLang(site(), "e1"), /altLangInvalid/);
  assert.throws(() => page.addSecondLang(site(), "EN"), /altLangInvalid/);
  assert.throws(() => page.addSecondLang(bilingual(), "de"), /altLangExists/);
  const filled = site();
  filled.pages.push({ slug: "en", title: "English", nodes: [] });
  assert.throws(() => page.addSecondLang(filled, "en"), /altLangTaken/);
});

test("çeviri sayfası: adres dil önekli, ortak bloklar o dilin ana sayfasından", () => {
  const s0 = bilingual();
  const { site: s, slug } = page.createTranslation(s0, "hakkimizda", { makeId: counter() });
  assert.equal(slug, "en/hakkimizda");
  const translation = find(s, slug);
  assert.equal(translation.translationOf, "hakkimizda");
  // Sayfa ikinci dilin sayfalarının sonunda.
  assert.deepEqual(
    s.pages.map((p) => p.slug),
    ["", "en", "en/hakkimizda", "hakkimizda", "iletisim"],
  );
  const enHome = find(s, "en");
  const typeId = (p, type) => p.nodes.find((n) => n.type === type).id;
  for (const type of ["HeaderMinimal", "LanguageSwitch", "Footer"]) {
    assert.equal(typeId(translation, type), typeId(enHome, type), `${type} ikinci dilin ortak bloğu olmalı`);
  }
  assert.notEqual(typeId(translation, "About"), "biz");
  // İkinci dilin menüsündeki "/hakkimizda" artık çeviriye gidiyor.
  assert.ok(find(s, "en").nodes[0].props.links.some((l) => l.href === "/en/hakkimizda"));
  // Aynı sayfa için ikinci kez: var olan çeviri, site değişmeden.
  const repeated = page.createTranslation(s, "hakkimizda");
  assert.equal(repeated.slug, "en/hakkimizda");
  assert.equal(repeated.site, s);
  // Ana sayfanın çevirisi zaten ikinci dilin ana sayfası.
  assert.equal(page.createTranslation(s, "").slug, "en");
  // İkinci dildeki sayfanın çevirisi açılmıyor; tek dilli sitede de.
  assert.throws(() => page.createTranslation(s, "en/hakkimizda"), /translationSource/);
  assert.throws(() => page.createTranslation(site(), "hakkimizda"), /translationSource/);
  assert.equal(SiteSchema.safeParse(s).success, true);
});

test("dil seçicinin bağlantıları: çeviri varsa ona, yoksa öteki dilin ana sayfasına", () => {
  const { site: s } = page.createTranslation(bilingual(), "hakkimizda", { makeId: counter() });
  const link = (slug) => core.langLinks(s.pages, slug, s.meta).map((d) => [d.lang, d.href, d.current]);
  assert.deepEqual(link(""), [
    ["tr", "/", true],
    ["en", "/en", false],
  ]);
  assert.deepEqual(link("en/hakkimizda"), [
    ["tr", "/hakkimizda", false],
    ["en", "/en/hakkimizda", true],
  ]);
  assert.deepEqual(link("iletisim"), [
    ["tr", "/iletisim", true],
    ["en", "/en", false],
  ]);
  // Tek dilli sitede satır yok.
  assert.deepEqual(core.langLinks(site().pages, "", site().meta), []);

  assert.equal(core.pageLang("en/hakkimizda", s.meta), "en");
  assert.equal(core.pageLang("hakkimizda", s.meta), "tr");
  assert.equal(core.langHomePage("en/hakkimizda", s.meta), "en");
  assert.deepEqual(
    core.sameLangPages(s.pages, "en", s.meta).map((p) => p.slug),
    ["en", "en/hakkimizda"],
  );
  assert.equal(core.translationPeer(s.pages, "iletisim", s.meta), null);
  assert.equal(core.translationPeer(s.pages, "en", s.meta), "");
});

test("adres değişince çeviri bağı taşınıyor; sayfa silinince temizleniyor", () => {
  let { site: s } = page.createTranslation(bilingual(), "hakkimizda", { makeId: counter() });
  s = page.updatePage(s, "hakkimizda", { slug: "biz" });
  assert.equal(find(s, "en/hakkimizda").translationOf, "biz");
  // İkinci dilin ana sayfasının adresi dilin kodu, değişmiyor; silinmiyor.
  assert.equal(page.updatePage(s, "en", { slug: "ingilizce" }).pages.some((p) => p.slug === "en"), true);
  assert.equal(page.deletePage(s, "en").removed, 0);
  // Birincil sayfa silinince çevirisi kalıyor ama bağı gidiyor.
  s = page.deletePage(s, "biz").site;
  assert.equal(find(s, "en/hakkimizda").translationOf, undefined);
  assert.equal(SiteSchema.safeParse(s).success, true);
});

test("ikinci dile sayfa eklemek: adres öneki, o dilin ortak blokları", () => {
  const s0 = bilingual();
  const s = page.addPage(s0, { title: "Contact", slug: "en/contact", addToMenu: false });
  const updated = find(s, "en/contact");
  const enHome = find(s, "en");
  assert.deepEqual(
    updated.nodes.map((n) => n.id),
    enHome.nodes.filter((n) => ["HeaderMinimal", "LanguageSwitch", "Footer"].includes(n.type)).map((n) => n.id),
  );
  // Önek dilin kendisi değilse adres geçersiz.
  assert.throws(() => page.addPage(s0, { title: "x", slug: "en/", addToMenu: false }));
  assert.equal(core.slugIssue("en/about", ["", "en"], "en"), null);
  assert.equal(core.slugIssue("en/about", ["", "en"], null) !== null, true);
});

test("ikinci dil kapanınca o dilin sayfaları, dil seçici ve çeviri bağları gidiyor", () => {
  const { site: s0 } = page.createTranslation(bilingual(), "hakkimizda", { makeId: counter() });
  const s = page.removeSecondLang(s0);
  assert.equal(s.meta.altLang, undefined);
  assert.deepEqual(
    s.pages.map((p) => p.slug),
    ["", "hakkimizda", "iletisim"],
  );
  for (const p of s.pages) {
    assert.ok(!p.nodes.some((n) => n.type === "LanguageSwitch"));
    assert.equal(p.translationOf, undefined);
  }
  assert.equal(SiteSchema.safeParse(s).success, true);
});

test("şema: ikinci dilin ana sayfası şart, kod sitenin dili olamaz", () => {
  const withoutHome = { ...site(), meta: { ...site().meta, altLang: "en" } };
  const r = SiteSchema.safeParse(withoutHome);
  assert.equal(r.success, false);
  assert.ok(r.error.issues.some((i) => i.path.join(".") === "meta.altLang"));

  // Sitenin diliyle aynı kod yok sayılıyor: site tek dilli okunur, "en"
  // sıradan bir adres olur (editör bu kodu zaten seçtirmiyor).
  const same = bilingual();
  same.meta.altLang = "tr";
  assert.equal(core.secondLang(same.meta), null);
  assert.equal(SiteSchema.safeParse(same).success, true);
  assert.deepEqual(core.langLinks(same.pages, "", same.meta), []);

  // Dil öneki ancak ikinci dil açıkken geçerli.
  const prefixed = site();
  prefixed.pages.push({ slug: "en/about", title: "About", nodes: [] });
  assert.equal(SiteSchema.safeParse(prefixed).success, false);
});
