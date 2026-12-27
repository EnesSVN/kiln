import assert from "node:assert/strict";
import test from "node:test";

/**
 * Bilingual site: turning the second language on and off, the translation
 * page, address rules, the language switch's links and the schema's checks
 * (lib/pages.ts, lib/pages-core.mjs, lib/schema.ts). The real claims:
 *
 * - the second language's pages are at "en", "en/<address>"; their ids are
 *   separate from the primary language, shared blocks are shared within
 *   their own language;
 * - the language switch goes to the translation on a page that has one,
 *   and to the other language's home page otherwise;
 * - when an address changes or a page is deleted, the translation link is
 *   kept or cleaned up;
 * - when the second language is turned off, nothing of that language is
 *   left.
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

// A fixed id: a number that grows on every call, with the type as prefix.
const counter = () => {
  let i = 0;
  return (type) => `${type}-${++i}`;
};
const bilingual = () => page.addSecondLang(site(), "en", { langPicker: selector(), makeId: counter() });
const find = (s, slug) => s.pages.find((p) => p.slug === slug);

test("when the second language is turned on, its home page is a copy of the primary one with separate ids", () => {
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
  for (const n of en.nodes) assert.ok(!primaryIds.has(n.id), `the ${n.type} id must be separate`);
  // Links to the page's own section and to the home page go to that language's home page.
  const menu = en.nodes[0].props.links.map((l) => l.href);
  assert.deepEqual(menu, ["/en#hizmetler", "/hakkimizda"]);
  assert.equal(en.nodes.at(-1).props.links.items[0].href, "/en");
  // The language switch is on every page in the site's language, under the menu, with the same id (a shared block).
  for (const slug of ["", "hakkimizda", "iletisim"]) {
    const nodes = find(s, slug).nodes;
    assert.equal(nodes[1].type, "LanguageSwitch");
    assert.equal(nodes[1].id, "dil");
  }
  assert.equal(SiteSchema.safeParse(s).success, true);
});

test("the second language turns on only with a valid, different and free code", () => {
  assert.throws(() => page.addSecondLang(site(), "tr"), /altLangInvalid/);
  assert.throws(() => page.addSecondLang(site(), "e1"), /altLangInvalid/);
  assert.throws(() => page.addSecondLang(site(), "EN"), /altLangInvalid/);
  assert.throws(() => page.addSecondLang(bilingual(), "de"), /altLangExists/);
  const filled = site();
  filled.pages.push({ slug: "en", title: "English", nodes: [] });
  assert.throws(() => page.addSecondLang(filled, "en"), /altLangTaken/);
  const entries = { ...site(), collections: [{ name: "en", label: "EN", fields: [], entries: [], pages: true }] };
  assert.throws(() => page.addSecondLang(entries, "en"), /altLangTakenByEntries/);
  entries.collections[0].pages = undefined;
  assert.doesNotThrow(() => page.addSecondLang(entries, "en"));
});

test("translation page: the address has the language prefix, shared blocks come from that language's home page", () => {
  const s0 = bilingual();
  const { site: s, slug } = page.createTranslation(s0, "hakkimizda", { makeId: counter() });
  assert.equal(slug, "en/hakkimizda");
  const translation = find(s, slug);
  assert.equal(translation.translationOf, "hakkimizda");
  // The page is at the end of the second language's pages.
  assert.deepEqual(
    s.pages.map((p) => p.slug),
    ["", "en", "en/hakkimizda", "hakkimizda", "iletisim"],
  );
  const enHome = find(s, "en");
  const typeId = (p, type) => p.nodes.find((n) => n.type === type).id;
  for (const type of ["HeaderMinimal", "LanguageSwitch", "Footer"]) {
    assert.equal(typeId(translation, type), typeId(enHome, type), `${type} must be the second language's shared block`);
  }
  assert.notEqual(typeId(translation, "About"), "biz");
  // "/hakkimizda" in the second language's menu now goes to the translation.
  assert.ok(find(s, "en").nodes[0].props.links.some((l) => l.href === "/en/hakkimizda"));
  // A second time for the same page: the existing translation, the site unchanged.
  const repeated = page.createTranslation(s, "hakkimizda");
  assert.equal(repeated.slug, "en/hakkimizda");
  assert.equal(repeated.site, s);
  // The home page's translation is already the second language's home page.
  assert.equal(page.createTranslation(s, "").slug, "en");
  // The translation of a page in the second language does not open; nor on a one-language site.
  assert.throws(() => page.createTranslation(s, "en/hakkimizda"), /translationSource/);
  assert.throws(() => page.createTranslation(site(), "hakkimizda"), /translationSource/);
  assert.equal(SiteSchema.safeParse(s).success, true);
});

test("language switch links: to the translation if there is one, otherwise to the other language's home page", () => {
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
  // No rows on a one-language site.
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

test("when the address changes the translation link moves; when the page is deleted it is cleaned up", () => {
  let { site: s } = page.createTranslation(bilingual(), "hakkimizda", { makeId: counter() });
  s = page.updatePage(s, "hakkimizda", { slug: "biz" });
  assert.equal(find(s, "en/hakkimizda").translationOf, "biz");
  // The second language's home page address is the language code; it does not change and is not deleted.
  assert.equal(page.updatePage(s, "en", { slug: "ingilizce" }).pages.some((p) => p.slug === "en"), true);
  assert.equal(page.deletePage(s, "en").removed, 0);
  // When the primary page is deleted, its translation stays but the link goes.
  s = page.deletePage(s, "biz").site;
  assert.equal(find(s, "en/hakkimizda").translationOf, undefined);
  assert.equal(SiteSchema.safeParse(s).success, true);
});

test("adding a page to the second language: the address prefix, that language's shared blocks", () => {
  const s0 = bilingual();
  const s = page.addPage(s0, { title: "Contact", slug: "en/contact", addToMenu: false });
  const updated = find(s, "en/contact");
  const enHome = find(s, "en");
  assert.deepEqual(
    updated.nodes.map((n) => n.id),
    enHome.nodes.filter((n) => ["HeaderMinimal", "LanguageSwitch", "Footer"].includes(n.type)).map((n) => n.id),
  );
  // If the prefix is not the language itself, the address is invalid.
  assert.throws(() => page.addPage(s0, { title: "x", slug: "en/", addToMenu: false }));
  assert.equal(core.slugIssue("en/about", ["", "en"], "en"), null);
  assert.equal(core.slugIssue("en/about", ["", "en"], null) !== null, true);
});

test("when the second language is turned off, its pages, the language switch and the translation links go", () => {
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

test("schema: the second language's home page is required, the code cannot be the site's language", () => {
  const withoutHome = { ...site(), meta: { ...site().meta, altLang: "en" } };
  const r = SiteSchema.safeParse(withoutHome);
  assert.equal(r.success, false);
  assert.ok(r.error.issues.some((i) => i.path.join(".") === "meta.altLang"));

  // A code equal to the site's language is ignored: the site reads as
  // one-language and "en" becomes an ordinary address (the editor does not
  // offer this code anyway).
  const same = bilingual();
  same.meta.altLang = "tr";
  assert.equal(core.secondLang(same.meta), null);
  assert.equal(SiteSchema.safeParse(same).success, true);
  assert.deepEqual(core.langLinks(same.pages, "", same.meta), []);

  // A language prefix is valid only while the second language is on.
  const prefixed = site();
  prefixed.pages.push({ slug: "en/about", title: "About", nodes: [] });
  assert.equal(SiteSchema.safeParse(prefixed).success, false);
});
