import assert from "node:assert/strict";
import test from "node:test";

/**
 * Multiple pages: the schema moving old records over, address rules and
 * the editor's page operations (lib/pages.ts). The real claims:
 *
 * - an old one-page site (version 1) becomes the home page without losing
 *   anything;
 * - the menu, announcement and footer stay the same on every page;
 * - when a page's address changes or the page is deleted, the links to it
 *   do not go dead.
 */
const { parseSite, SiteSchema } = await import("../.test-build/lib/schema.js");
const page = await import("../.test-build/lib/pages.js");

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
  props: { brand: "Kesit", links: [{ label: "Hizmetler", href: "#hizmetler" }, { label: "Blog", href: "https://x.dev" }] },
});
const alt = () => ({
  id: "alt",
  type: "Footer",
  props: { links: { items: [{ label: "Hizmetler", href: "#hizmetler" }] } },
});

const site = () => ({
  id: "s1",
  version: 2,
  meta: { title: "Kesit", description: "Mimarlık", lang: "tr" },
  tokens: TOKENS,
  pages: [
    {
      slug: "",
      title: "Ana sayfa",
      nodes: [
        max(),
        { id: "h", type: "HeroText", props: { title: "Merhaba" } },
        { id: "svc", type: "Services", props: { anchorId: "hizmetler", title: "Hizmetler" } },
        alt(),
      ],
    },
  ],
});

test("M8/M68: index, 404 and 500 are reserved; a page saved with these addresses moves along with its links", () => {
  for (const slug of ["index", "404", "500"]) assert.equal(page.slugIssue(slug, []), "pageSlugReserved", slug);
  const s = site();
  s.pages[0].nodes[0].props.links.push({ label: "Dizin", href: "/index#ekip" }, { label: "Yok", href: "/404" });
  s.pages.push(
    { slug: "index", title: "Dizin", nodes: [{ id: "a", type: "Article", props: { body: "[bak](/index) ve [ana](/)" } }] },
    { slug: "404", title: "Yok", nodes: [] },
  );
  const readCache = parseSite(s);
  assert.deepEqual(
    readCache.pages.map((p) => p.slug),
    ["", "index-sayfa", "404-sayfa"],
  );
  const visibleLinks = readCache.pages[0].nodes[0].props.links.map((l) => l.href);
  assert.deepEqual(visibleLinks, ["#hizmetler", "https://x.dev", "/index-sayfa#ekip", "/404-sayfa"]);
  assert.equal(readCache.pages[1].nodes[0].props.body, "[bak](/index-sayfa) ve [ana](/)");
  // A site with no problems passes as it is.
  assert.deepEqual(parseSite(site()), parseSite(site()));
});

test("an old one-page site (version 1) is read as the home page", () => {
  const { pages, ...meta } = site();
  const old = { ...meta, version: 1, nodes: pages[0].nodes };
  const readCache = parseSite(old);
  assert.equal(readCache.version, 2);
  assert.equal(readCache.pages.length, 1);
  assert.equal(readCache.pages[0].slug, "");
  assert.equal(readCache.pages[0].title, "Ana sayfa");
  assert.deepEqual(readCache.pages[0].nodes, old.nodes);
  assert.equal("nodes" in readCache, false);
});

test("an old English site's home page gets the name Home", () => {
  const { pages, ...meta } = site();
  const old = { ...meta, meta: { ...meta.meta, lang: "en" }, version: 1, nodes: [] };
  assert.equal(parseSite(old).pages[0].title, "Home");
});

test("schema: exactly one home page and valid, unique addresses", () => {
  const error = (update) => {
    const s = site();
    update(s);
    const r = SiteSchema.safeParse(s);
    assert.equal(r.success, false, JSON.stringify(s.pages.map((p) => p.slug)));
  };
  error((s) => (s.pages[0].slug = "giris"));
  error((s) => s.pages.push({ slug: "", title: "İkinci", nodes: [] }));
  error((s) => s.pages.push({ slug: "Hakkimizda", title: "x", nodes: [] }));
  error((s) => s.pages.push({ slug: "a--b", title: "x", nodes: [] }));
  error((s) => s.pages.push({ slug: "x", title: "x", nodes: [] }, { slug: "x", title: "y", nodes: [] }));
  error((s) => (s.pages = []));

  const s = site();
  s.pages.push({ slug: "hakkimizda", title: "Hakkımızda", nodes: [] });
  assert.equal(SiteSchema.safeParse(s).success, true);
  // A reserved address is not rejected; it is moved to a new address (below).
  s.pages.push({ slug: "sitemap", title: "x", nodes: [] });
  assert.equal(SiteSchema.parse(s).pages.at(-1).slug, "sitemap-sayfa");
});

test("address generation simplifies Turkish letters and skips reserved addresses", () => {
  assert.equal(page.makeSlug("Hakkımızda & Ekibimiz"), "hakkimizda-ekibimiz");
  assert.equal(page.makeSlug("  Sıkça Sorulan Sorular  "), "sikca-sorulan-sorular");
  const s = site();
  s.pages.push({ slug: "hakkimizda", title: "Hakkımızda", nodes: [] });
  assert.equal(page.freeSlug(s, "Hakkımızda"), "hakkimizda-2");
  assert.equal(page.freeSlug(s, "Sitemap"), "sitemap-2");
  assert.equal(page.freeSlug(s, "★"), "sayfa");
  assert.equal(page.slugIssue("", []), "pageSlugEmpty");
  assert.equal(page.slugIssue("api", []), "pageSlugReserved");
  assert.equal(page.slugIssue("a_b", []), "pageSlugInvalid");
  assert.equal(page.slugIssue("hakkimizda", ["hakkimizda"]), "pageSlugTaken");
  assert.equal(page.slugIssue("hakkimizda", []), null);
});

test("add page: shared blocks come with the same id, anchors go to the home page, a link in the menu", () => {
  const once = site();
  const clone = JSON.parse(JSON.stringify(once));
  const s = page.addPage(once, { title: "Hakkımızda", slug: "hakkimizda", addToMenu: true });
  assert.deepEqual(once, clone, "the given site did not change");

  const updated = s.pages[1];
  assert.equal(updated.slug, "hakkimizda");
  assert.deepEqual(
    updated.nodes.map((n) => n.id),
    ["ust", "alt"],
    "menu at the top, footer at the bottom, the blocks in between are not copied",
  );
  const menu = updated.nodes[0].props.links;
  assert.deepEqual(menu, [
    { label: "Hizmetler", href: "/#hizmetler" },
    { label: "Blog", href: "https://x.dev" },
    { label: "Hakkımızda", href: "/hakkimizda" },
  ]);
  // The menu on the home page got the same change too; the copies are separate objects.
  assert.deepEqual(s.pages[0].nodes[0].props, updated.nodes[0].props);
  assert.notEqual(s.pages[0].nodes[0].props, updated.nodes[0].props);
  assert.equal(s.pages[1].nodes[1].props.links.items[0].href, "/#hizmetler");
  // The block that is not shared was not touched.
  assert.equal(s.pages[0].nodes[2], once.pages[0].nodes[2]);
  assert.equal(SiteSchema.safeParse(s).success, true);
});

test("add page: without adding to the menu, and with an invalid address", () => {
  const s = page.addPage(site(), { title: "Gizli", slug: "gizli", addToMenu: false });
  assert.equal(s.pages[1].nodes[0].props.links.length, 2);
  assert.throws(() => page.addPage(s, { title: "x", slug: "gizli", addToMenu: false }), /pageSlugTaken/);
  assert.throws(() => page.addPage(s, { title: "x", slug: "robots", addToMenu: false }), /pageSlugReserved/);
});

test("shared block: when it changes on one page it changes on the other pages too", () => {
  let s = page.addPage(site(), { title: "Hakkımızda", slug: "hakkimizda", addToMenu: true });
  const nodes = JSON.parse(JSON.stringify(s.pages[1].nodes));
  nodes[0].props.brand = "Kesit Mimarlık";
  s = page.writePageNodes(s, "hakkimizda", nodes);
  assert.equal(s.pages[0].nodes[0].props.brand, "Kesit Mimarlık");
  assert.ok(page.isShared(s, "ust", ""));
  assert.ok(!page.isShared(s, "h", ""));
});

test("when the address changes, links and a menu text with the same name move to the new page", () => {
  let s = page.addPage(site(), { title: "Hakkımızda", slug: "hakkimizda", addToMenu: true });
  s.pages[0].nodes[1].props.cta = { label: "Ekibi tanı", href: "/hakkimizda#ekip" };
  s = page.updatePage(s, "hakkimizda", { title: "Biz", slug: "biz" });
  assert.deepEqual(
    s.pages.map((p) => [p.slug, p.title]),
    [
      ["", "Ana sayfa"],
      ["biz", "Biz"],
    ],
  );
  for (const p of s.pages) assert.deepEqual(p.nodes[0].props.links[2], { label: "Biz", href: "/biz" });
  assert.deepEqual(s.pages[0].nodes[1].props.cta, { label: "Ekibi tanı", href: "/biz#ekip" });
  // The home page's anchors ("/#hizmetler") were not touched.
  assert.equal(s.pages[1].nodes[0].props.links[0].href, "/#hizmetler");
});

test("the description can be deleted; the home page's address does not change", () => {
  let s = page.addPage(site(), {
    title: "Hakkımızda",
    slug: "hakkimizda",
    description: "Biz kimiz",
    addToMenu: false,
  });
  assert.equal(s.pages[1].description, "Biz kimiz");
  s = page.updatePage(s, "hakkimizda", { description: undefined });
  assert.equal("description" in s.pages[1], false);
  s = page.updatePage(s, "", { title: "Giriş", slug: "giris" });
  assert.equal(s.pages[0].slug, "");
  assert.equal(s.pages[0].title, "Giriş");
});

test("search and sharing settings: saved, and deleted with their key when emptied", () => {
  let s = page.addPage(site(), { title: "Hakkımızda", slug: "hakkimizda", addToMenu: false });
  s = page.updatePage(s, "hakkimizda", {
    seoTitle: "  Biz kimiz | Kesit  ",
    ogImage: "/paylas.png",
    noindex: true,
  });
  const p = s.pages[1];
  assert.equal(p.seoTitle, "Biz kimiz | Kesit");
  assert.equal(p.ogImage, "/paylas.png");
  assert.equal(p.noindex, true);
  assert.doesNotThrow(() => parseSite(s));
  // Changing another field does not touch the settings.
  s = page.updatePage(s, "hakkimizda", { title: "Biz" });
  assert.equal(s.pages[1].seoTitle, "Biz kimiz | Kesit");
  s = page.updatePage(s, "hakkimizda", { seoTitle: "", ogImage: undefined, noindex: false });
  for (const field of ["seoTitle", "ogImage", "noindex"]) assert.equal(field in s.pages[1], false, field);
});

test("page title, description and share image: the site's own if empty", () => {
  const s = site();
  s.meta.ogImage = "/site.png";
  const home = s.pages[0];
  const otherPage = { slug: "surec", title: "Süreç", nodes: [] };
  assert.equal(page.pageTitle(s, home), "Kesit");
  assert.equal(page.pageTitle(s, otherPage), "Süreç | Kesit");
  assert.equal(page.pageTitle(s, { ...otherPage, seoTitle: "Nasıl çalışıyoruz" }), "Nasıl çalışıyoruz");
  assert.equal(page.pageDescription(s, otherPage), "Mimarlık");
  // The home page's own description is used too (the panel shows that field).
  assert.equal(page.pageDescription(s, { ...home, description: "Giriş" }), "Giriş");
  assert.equal(page.pageImage(s, otherPage), "/site.png");
  assert.equal(page.pageImage(s, { ...otherPage, ogImage: "/surec.png" }), "/surec.png");
  assert.equal(page.pageImage({ ...s, meta: { ...s.meta, ogImage: undefined } }, otherPage), undefined);
});

test("when a page is deleted its links in the lists go, counted once per link", () => {
  let s = page.addPage(site(), { title: "Hakkımızda", slug: "hakkimizda", addToMenu: true });
  s = page.addPage(s, { title: "Blog", slug: "blog", addToMenu: true });
  const { site: after, removed } = page.deletePage(s, "hakkimizda");
  assert.equal(removed, 1, "the menu is on three pages but it is one link");
  assert.deepEqual(
    after.pages.map((p) => p.slug),
    ["", "blog"],
  );
  for (const p of after.pages) {
    assert.ok(!JSON.stringify(p.nodes).includes("/hakkimizda"));
    assert.equal(p.nodes[0].props.links.at(-1).href, "/blog");
  }
  assert.equal(page.deletePage(after, "").site, after, "the home page cannot be deleted");
});

test("M10: service card and logo links move along with the page address", () => {
  let s = page.addPage(site(), { title: "Hakkımızda", slug: "hakkimizda", addToMenu: false });
  s.pages[0].nodes[2].props.items = [
    { icon: "check", title: "Ekip", text: "…", href: "/hakkimizda#ekip" },
    { icon: "check", title: "Dış", text: "…", href: "https://x.dev" },
  ];
  s.pages[0].nodes.splice(3, 0, {
    id: "logo",
    type: "LogoStrip",
    props: { items: [{ image: { src: "/a.png", alt: "A" }, href: "/hakkimizda" }] },
  });
  s = page.updatePage(s, "hakkimizda", { title: "Hakkımızda", slug: "biz" });
  const [team, external] = s.pages[0].nodes[2].props.items;
  assert.equal(team.href, "/biz#ekip");
  assert.equal(team.title, "Ekip", "the title of a card without a label is not touched");
  assert.equal(external.href, "https://x.dev");
  assert.equal(s.pages[0].nodes[3].props.items[0].href, "/biz");
});

test("M59: when a page is deleted the card stays, and the link in the post turns into plain text", () => {
  let s = page.addPage(site(), { title: "Ekip", slug: "ekip", addToMenu: true });
  s.pages[0].nodes.splice(3, 0, {
    id: "kart",
    type: "Kartlar",
    props: {
      items: [
        { title: "Biz kimiz", text: "Uzun anlatım", label: "Tanış", href: "/ekip" },
        { label: "Ekip", href: "/ekip" },
      ],
    },
  });
  s.pages[0].nodes.splice(4, 0, {
    id: "yazi",
    type: "Article",
    props: { body: "Bize [ekibimiz](/ekip#usta) ve [blog](https://x.dev) yazıyor." },
  });
  const { site: after, removed } = page.deletePage(s, "ekip");
  const items = after.pages[0].nodes[3].props.items;
  assert.equal(items.length, 1, "only the label+address item left the list");
  assert.equal(items[0].title, "Biz kimiz", "the card's content is in place");
  assert.equal(after.pages[0].nodes[4].props.body, "Bize ekibimiz ve [blog](https://x.dev) yazıyor.");
  // The link in the menu, the plain link in the card list and the link in the post.
  assert.equal(removed, 3);
});

test("order: the home page always first", () => {
  let s = page.addPage(site(), { title: "A", slug: "a", addToMenu: false });
  s = page.addPage(s, { title: "B", slug: "b", addToMenu: false });
  assert.deepEqual(page.movePage(s, "b", -1).pages.map((p) => p.slug), ["", "b", "a"]);
  assert.equal(page.movePage(s, "a", -1), s);
  assert.equal(page.movePage(s, "", 1), s);
});

test("preview links are turned into preview addresses; outside addresses are not touched", () => {
  const s = page.addPage(site(), { title: "Hakkımızda", slug: "hakkimizda", addToMenu: true });
  const path = (target, anchor) => `/preview/x${target ? `/${target}` : ""}${anchor ? `#${anchor}` : ""}`;
  const home = page.previewNodes(s, "", path);
  assert.deepEqual(
    home[0].props.links.map((l) => l.href),
    ["#hizmetler", "https://x.dev", "/preview/x/hakkimizda"],
  );
  const hk = page.previewNodes(s, "hakkimizda", path);
  assert.equal(hk[0].props.links[0].href, "/preview/x#hizmetler");
  // The original site did not change.
  assert.equal(s.pages[0].nodes[0].props.links[0].href, "/#hizmetler");
});

test("the header logo goes to the home page in the preview too (M13)", () => {
  let s = page.addPage(site(), { title: "Hakkımızda", slug: "hakkimizda", addToMenu: true });
  s = page.addPage(s, {
    title: "İletişim",
    slug: "iletisim",
    addToMenu: false,
    nodes: [{ id: "u2", type: "HeaderSplit", props: { logo: "Kesit", logoHref: "/hakkimizda#ekip", links: [] } }],
  });
  const path = (target, anchor) => `/preview/x${target ? `/${target}` : ""}${anchor ? `#${anchor}` : ""}`;
  // A header without logoHref in its data: the logo goes to the previewed
  // site's home page, not the studio's; on a sub-page as well.
  assert.equal(page.previewNodes(s, "", path)[0].props.logoHref, "/preview/x");
  assert.equal(page.previewNodes(s, "hakkimizda", path)[0].props.logoHref, "/preview/x");
  // A given address is translated like the other links too.
  assert.equal(
    page.previewNodes(s, "iletisim", path).find((n) => n.id === "u2").props.logoHref,
    "/preview/x/hakkimizda#ekip",
  );
  // No logo address is added to blocks that are not headers; the original site does not change.
  assert.ok(!("logoHref" in page.previewNodes(s, "", path)[1].props));
  assert.ok(!("logoHref" in s.pages[0].nodes[0].props));
});

test("links in the post text are translated in the preview and when the address changes", () => {
  let s = page.addPage(site(), { title: "Hakkımızda", slug: "hakkimizda", addToMenu: false });
  s = page.addPage(s, {
    title: "Yazı",
    slug: "yazi",
    addToMenu: false,
    post: { date: "2026-12-01" },
    nodes: [
      {
        id: "m",
        type: "Article",
        props: { body: "[Biz](/hakkimizda), [bölüm](/hakkimizda#ekip), [dış](https://x.dev), [yok](/yok)" },
      },
    ],
  });
  const path = (target, anchor) => `/preview/x${target ? `/${target}` : ""}${anchor ? `#${anchor}` : ""}`;
  const text = () => s.pages.find((p) => p.slug === "yazi").nodes.find((n) => n.id === "m").props.body;
  const on = page.previewNodes(s, "yazi", path).find((n) => n.id === "m").props.body;
  assert.equal(on, "[Biz](/preview/x/hakkimizda), [bölüm](/preview/x/hakkimizda#ekip), [dış](https://x.dev), [yok](/yok)");
  s = page.updatePage(s, "hakkimizda", { slug: "biz" });
  assert.equal(text(), "[Biz](/biz), [bölüm](/biz#ekip), [dış](https://x.dev), [yok](/yok)");
});

test("the schema does not reject an invalid theme colour, it repairs it to the default (M2)", () => {
  const site = parseSite({
    version: 2,
    meta: { title: "Kesit", description: "" },
    tokens: { ...TOKENS, colors: { ...TOKENS.colors, bg: "#fffff", primary: 'red;}"', fg: 42 } },
    pages: [{ slug: "", title: "Ana sayfa", nodes: [] }],
  });
  assert.equal(site.tokens.colors.bg, "#ffffff");
  assert.equal(site.tokens.colors.primary, "#14181d");
  assert.equal(site.tokens.colors.fg, "#14181d");
  // Valid colours stay as they are.
  assert.equal(site.tokens.colors.muted, "#666");
});
