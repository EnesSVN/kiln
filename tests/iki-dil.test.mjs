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
const sayfa = await import("../.test-build/lib/pages.js");
const cekirdek = await import("../lib/pages-core.mjs");

const TOKENS = {
  colors: { bg: "#fff", fg: "#000", muted: "#666", primary: "#000", primaryFg: "#fff", border: "#eee" },
  font: { heading: "inter", body: "inter" },
  scale: { h1: 65, h2: 33, h3: 21, body: 17 },
  radius: 8,
  spacing: "normal",
};

const ust = () => ({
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
const secici = () => ({ id: "dil", type: "LanguageSwitch", props: { align: "right", display: "names" } });

const site = () => ({
  id: "s1",
  version: 2,
  meta: { title: "Kesit", description: "Mimarlık", lang: "tr" },
  tokens: TOKENS,
  pages: [
    { slug: "", title: "Ana sayfa", nodes: [ust(), { id: "sss", type: "FAQ", props: { title: "Sorular" } }, alt()] },
    { slug: "hakkimizda", title: "Hakkımızda", nodes: [ust(), { id: "biz", type: "About", props: {} }, alt()] },
    { slug: "iletisim", title: "İletişim", nodes: [ust(), alt()] },
  ],
});

// Sabit kimlik: her çağrıda artan sayı, tip önekiyle.
const sayac = () => {
  let i = 0;
  return (tip) => `${tip}-${++i}`;
};
const iki = () => sayfa.ikinciDiliAc(site(), "en", { dilSecici: secici(), kimlik: sayac() });
const bul = (s, slug) => s.pages.find((p) => p.slug === slug);

test("ikinci dil açılınca o dilin ana sayfası birincilin kopyası, kimlikleri ayrı", () => {
  const s = iki();
  assert.equal(s.meta.altLang, "en");
  assert.deepEqual(
    s.pages.map((p) => p.slug),
    ["", "en", "hakkimizda", "iletisim"],
  );
  const en = bul(s, "en");
  assert.deepEqual(
    en.nodes.map((n) => n.type),
    ["HeaderMinimal", "LanguageSwitch", "FAQ", "Footer"],
  );
  const birincilKimlikler = new Set(bul(s, "").nodes.map((n) => n.id));
  for (const n of en.nodes) assert.ok(!birincilKimlikler.has(n.id), `${n.type} kimliği ayrı olmalı`);
  // Sayfanın kendi bölümüne ve ana sayfaya giden bağlantılar o dilin ana sayfasına.
  const menu = en.nodes[0].props.links.map((l) => l.href);
  assert.deepEqual(menu, ["/en#hizmetler", "/hakkimizda"]);
  assert.equal(en.nodes.at(-1).props.links.items[0].href, "/en");
  // Dil seçici sitenin dilindeki her sayfada, menünün altında, aynı kimlikle (ortak blok).
  for (const slug of ["", "hakkimizda", "iletisim"]) {
    const nodes = bul(s, slug).nodes;
    assert.equal(nodes[1].type, "LanguageSwitch");
    assert.equal(nodes[1].id, "dil");
  }
  assert.equal(SiteSchema.safeParse(s).success, true);
});

test("ikinci dil yalnızca geçerli, farklı ve boş bir kodla açılıyor", () => {
  assert.throws(() => sayfa.ikinciDiliAc(site(), "tr"), /altLangInvalid/);
  assert.throws(() => sayfa.ikinciDiliAc(site(), "e1"), /altLangInvalid/);
  assert.throws(() => sayfa.ikinciDiliAc(site(), "EN"), /altLangInvalid/);
  assert.throws(() => sayfa.ikinciDiliAc(iki(), "de"), /altLangExists/);
  const dolu = site();
  dolu.pages.push({ slug: "en", title: "English", nodes: [] });
  assert.throws(() => sayfa.ikinciDiliAc(dolu, "en"), /altLangTaken/);
});

test("çeviri sayfası: adres dil önekli, ortak bloklar o dilin ana sayfasından", () => {
  const s0 = iki();
  const { site: s, slug } = sayfa.ceviriOlustur(s0, "hakkimizda", { kimlik: sayac() });
  assert.equal(slug, "en/hakkimizda");
  const ceviri = bul(s, slug);
  assert.equal(ceviri.translationOf, "hakkimizda");
  // Sayfa ikinci dilin sayfalarının sonunda.
  assert.deepEqual(
    s.pages.map((p) => p.slug),
    ["", "en", "en/hakkimizda", "hakkimizda", "iletisim"],
  );
  const enAna = bul(s, "en");
  const tipKimlik = (p, tip) => p.nodes.find((n) => n.type === tip).id;
  for (const tip of ["HeaderMinimal", "LanguageSwitch", "Footer"]) {
    assert.equal(tipKimlik(ceviri, tip), tipKimlik(enAna, tip), `${tip} ikinci dilin ortak bloğu olmalı`);
  }
  assert.notEqual(tipKimlik(ceviri, "About"), "biz");
  // İkinci dilin menüsündeki "/hakkimizda" artık çeviriye gidiyor.
  assert.ok(bul(s, "en").nodes[0].props.links.some((l) => l.href === "/en/hakkimizda"));
  // Aynı sayfa için ikinci kez: var olan çeviri, site değişmeden.
  const tekrar = sayfa.ceviriOlustur(s, "hakkimizda");
  assert.equal(tekrar.slug, "en/hakkimizda");
  assert.equal(tekrar.site, s);
  // Ana sayfanın çevirisi zaten ikinci dilin ana sayfası.
  assert.equal(sayfa.ceviriOlustur(s, "").slug, "en");
  // İkinci dildeki sayfanın çevirisi açılmıyor; tek dilli sitede de.
  assert.throws(() => sayfa.ceviriOlustur(s, "en/hakkimizda"), /translationSource/);
  assert.throws(() => sayfa.ceviriOlustur(site(), "hakkimizda"), /translationSource/);
  assert.equal(SiteSchema.safeParse(s).success, true);
});

test("dil seçicinin bağlantıları: çeviri varsa ona, yoksa öteki dilin ana sayfasına", () => {
  const { site: s } = sayfa.ceviriOlustur(iki(), "hakkimizda", { kimlik: sayac() });
  const baglanti = (slug) => cekirdek.dilBaglantilari(s.pages, slug, s.meta).map((d) => [d.lang, d.href, d.current]);
  assert.deepEqual(baglanti(""), [
    ["tr", "/", true],
    ["en", "/en", false],
  ]);
  assert.deepEqual(baglanti("en/hakkimizda"), [
    ["tr", "/hakkimizda", false],
    ["en", "/en/hakkimizda", true],
  ]);
  assert.deepEqual(baglanti("iletisim"), [
    ["tr", "/iletisim", true],
    ["en", "/en", false],
  ]);
  // Tek dilli sitede satır yok.
  assert.deepEqual(cekirdek.dilBaglantilari(site().pages, "", site().meta), []);

  assert.equal(cekirdek.sayfaDili("en/hakkimizda", s.meta), "en");
  assert.equal(cekirdek.sayfaDili("hakkimizda", s.meta), "tr");
  assert.equal(cekirdek.dilAnaSayfasi("en/hakkimizda", s.meta), "en");
  assert.deepEqual(
    cekirdek.ayniDildekiler(s.pages, "en", s.meta).map((p) => p.slug),
    ["en", "en/hakkimizda"],
  );
  assert.equal(cekirdek.ceviriEsi(s.pages, "iletisim", s.meta), null);
  assert.equal(cekirdek.ceviriEsi(s.pages, "en", s.meta), "");
});

test("adres değişince çeviri bağı taşınıyor; sayfa silinince temizleniyor", () => {
  let { site: s } = sayfa.ceviriOlustur(iki(), "hakkimizda", { kimlik: sayac() });
  s = sayfa.sayfaGuncelle(s, "hakkimizda", { slug: "biz" });
  assert.equal(bul(s, "en/hakkimizda").translationOf, "biz");
  // İkinci dilin ana sayfasının adresi dilin kodu, değişmiyor; silinmiyor.
  assert.equal(sayfa.sayfaGuncelle(s, "en", { slug: "ingilizce" }).pages.some((p) => p.slug === "en"), true);
  assert.equal(sayfa.sayfaSil(s, "en").kaldirilan, 0);
  // Birincil sayfa silinince çevirisi kalıyor ama bağı gidiyor.
  s = sayfa.sayfaSil(s, "biz").site;
  assert.equal(bul(s, "en/hakkimizda").translationOf, undefined);
  assert.equal(SiteSchema.safeParse(s).success, true);
});

test("ikinci dile sayfa eklemek: adres öneki, o dilin ortak blokları", () => {
  const s0 = iki();
  const s = sayfa.sayfaEkle(s0, { title: "Contact", slug: "en/contact", menuyeEkle: false });
  const yeni = bul(s, "en/contact");
  const enAna = bul(s, "en");
  assert.deepEqual(
    yeni.nodes.map((n) => n.id),
    enAna.nodes.filter((n) => ["HeaderMinimal", "LanguageSwitch", "Footer"].includes(n.type)).map((n) => n.id),
  );
  // Önek dilin kendisi değilse adres geçersiz.
  assert.throws(() => sayfa.sayfaEkle(s0, { title: "x", slug: "en/", menuyeEkle: false }));
  assert.equal(cekirdek.slugSorunu("en/about", ["", "en"], "en"), null);
  assert.equal(cekirdek.slugSorunu("en/about", ["", "en"], null) !== null, true);
});

test("ikinci dil kapanınca o dilin sayfaları, dil seçici ve çeviri bağları gidiyor", () => {
  const { site: s0 } = sayfa.ceviriOlustur(iki(), "hakkimizda", { kimlik: sayac() });
  const s = sayfa.ikinciDiliKapat(s0);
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
  const anasiz = { ...site(), meta: { ...site().meta, altLang: "en" } };
  const r = SiteSchema.safeParse(anasiz);
  assert.equal(r.success, false);
  assert.ok(r.error.issues.some((i) => i.path.join(".") === "meta.altLang"));

  // Sitenin diliyle aynı kod yok sayılıyor: site tek dilli okunur, "en"
  // sıradan bir adres olur (editör bu kodu zaten seçtirmiyor).
  const ayni = iki();
  ayni.meta.altLang = "tr";
  assert.equal(cekirdek.ikinciDil(ayni.meta), null);
  assert.equal(SiteSchema.safeParse(ayni).success, true);
  assert.deepEqual(cekirdek.dilBaglantilari(ayni.pages, "", ayni.meta), []);

  // Dil öneki ancak ikinci dil açıkken geçerli.
  const onekli = site();
  onekli.pages.push({ slug: "en/about", title: "About", nodes: [] });
  assert.equal(SiteSchema.safeParse(onekli).success, false);
});
