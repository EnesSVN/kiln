import assert from "node:assert/strict";
import test from "node:test";

/**
 * Blog: the list from post pages, parsing the post text and the editor's
 * post operations. The real claims:
 *
 * - a post is not separate data but a page with its `post` field filled;
 *   the list is newest first and the cover comes from the "Post header"
 *   block;
 * - the post text produces no HTML and turns a dangerous link into plain
 *   text;
 * - removing the post mark does not delete the page, it only takes it off
 *   the list.
 */
const { postSummaries, formatDate } = await import("../.test-build/lib/posts.js");
const { parseRichText, parseInline, safeHref } = await import("../.test-build/lib/rich-text.js");
const { parseSite } = await import("../.test-build/lib/schema.js");
const page = await import("../.test-build/lib/pages.js");

const TOKENS = {
  colors: { bg: "#fff", fg: "#000", muted: "#666", primary: "#000", primaryFg: "#fff", border: "#eee" },
  font: { heading: "inter", body: "inter" },
  scale: { h1: 65, h2: 33, h3: 21, body: 17 },
  radius: 8,
  spacing: "normal",
};

const withCover = (src) => [{ id: "b", type: "PostHeader", props: { cover: { src, alt: "Kapak" } } }];

const site = () => ({
  id: "s1",
  version: 2,
  meta: { title: "Kesit", description: "Mimarlık", lang: "tr" },
  tokens: TOKENS,
  pages: [
    { slug: "", title: "Ana sayfa", nodes: [{ id: "ust", type: "HeaderMinimal", props: { links: [] } }] },
    { slug: "eski", title: "Eski yazı", post: { date: "2025-01-05" }, nodes: [] },
    { slug: "hakkimizda", title: "Hakkımızda", nodes: [] },
    {
      slug: "yeni",
      title: "Yeni yazı",
      description: "  Kısa özet  ",
      post: { date: "2026-03-14" },
      nodes: withCover("/kapak.webp"),
    },
  ],
});

test("the list takes only posts, newest first; summary and cover from the page", () => {
  const list = postSummaries(site().pages);
  assert.deepEqual(
    list.map((y) => y.slug),
    ["yeni", "eski"],
  );
  assert.deepEqual(list[0], {
    slug: "yeni",
    href: "/yeni",
    title: "Yeni yazı",
    date: "2026-03-14",
    excerpt: "Kısa özet",
    cover: { src: "/kapak.webp", alt: "Kapak" },
  });
  // A post without a summary or cover has no such key at all.
  assert.equal("excerpt" in list[1], false);
  assert.equal("cover" in list[1], false);
});

test("list: the home page cannot be a post, an empty cover does not count, an address can be given", () => {
  const s = site();
  s.pages[0].post = { date: "2026-01-01" };
  s.pages[1].nodes = withCover("  ");
  const list = postSummaries(s.pages, (slug) => `/preview/demo/${slug}`);
  assert.deepEqual(
    list.map((y) => y.href),
    ["/preview/demo/yeni", "/preview/demo/eski"],
  );
  assert.equal(list[1].cover, undefined);
});

test("the date is written in the site's language and without shifting", () => {
  assert.equal(formatDate("2026-03-14", "tr"), "14 Mart 2026");
  assert.equal(formatDate("2026-03-14", "en"), "March 14, 2026");
  // The first day of the month does not slip into the previous month in a time zone behind UTC.
  assert.equal(formatDate("2026-04-01", "en-US"), "April 1, 2026");
  assert.equal(formatDate("tarih-degil", "tr"), "tarih-degil");
});

test("M28: a sentence starting with an ordinal number does not turn into a list", () => {
  const singleLine = parseRichText("19. yüzyılda yapılan bina 3. katta onarıldı.");
  assert.deepEqual(singleLine.map((x) => x.type), ["p"]);
  assert.equal(singleLine[0].children[0].text, "19. yüzyılda yapılan bina 3. katta onarıldı.");

  const midText = parseRichText("Daire binanın\n3. katında, asansörlü.");
  assert.deepEqual(midText.map((x) => x.type), ["p"], "a line in the middle of a paragraph does not split the paragraph");
  assert.equal(midText[0].children[0].text, "Daire binanın 3. katında, asansörlü.");

  const notAList = parseRichText("2020. yıl çok yoğundu.\nİşler büyüdü.");
  assert.deepEqual(notAList.map((x) => x.type), ["p"]);
});

test("M28: a real ordered list keeps its numbering", () => {
  const one = parseRichText("1. Ölçü alınır");
  assert.deepEqual(one.map((x) => x.type), ["ol"], "a list starting with 1, even on a single line");
  assert.equal(one[0].start, undefined);

  const ink = parseRichText("3. Boya\n4. Montaj");
  assert.equal(ink[0].type, "ol");
  assert.equal(ink[0].start, 3, "a list starting at 3 starts at 3");
  assert.equal(ink[0].items.length, 2);

  const afterParagraph = parseRichText("Adımlar şöyle:\n1. Ölçü\n2. Çizim");
  assert.deepEqual(afterParagraph.map((x) => x.type), ["p", "ol"], "a list starting with 1 splits the paragraph");
});

test("post text: paragraph, heading, list and quote", () => {
  const b = parseRichText(
    "İlk satır\nikinci satır\n\n## Ara başlık\n### Küçük başlık\n- bir\n- iki\n1. sıra\n2) sıra\n> alıntı\n> sürüyor\nparagraf",
  );
  assert.deepEqual(
    b.map((x) => x.type),
    ["p", "h2", "h3", "ul", "ol", "quote", "p"],
  );
  assert.deepEqual(b[0].children, [{ type: "text", text: "İlk satır ikinci satır" }]);
  assert.equal(b[3].items.length, 2);
  assert.equal(b[4].items.length, 2);
  assert.deepEqual(b[5].children, [{ type: "text", text: "alıntı sürüyor" }]);
  assert.deepEqual(parseRichText(""), []);
  assert.deepEqual(parseRichText(" \n\r\n "), []);
  // A lone # is not a heading (the page's only h1 is in the post header).
  assert.equal(parseRichText("# Büyük")[0].type, "p");
});

test("inline: bold, italic, link; a dangerous address turns into plain text", () => {
  assert.deepEqual(parseInline("a **kalın *eğik*** b"), [
    { type: "text", text: "a " },
    { type: "strong", children: [{ type: "text", text: "kalın " }, { type: "em", children: [{ type: "text", text: "eğik" }] }] },
    { type: "text", text: " b" },
  ]);
  assert.deepEqual(parseInline("[site](https://x.dev) ve [kötü](javascript:alert(1))"), [
    { type: "link", href: "https://x.dev", children: [{ type: "text", text: "site" }] },
    { type: "text", text: " ve " },
    // A parenthesis inside the address now belongs to the address; no ")" is left over outside.
    { type: "text", text: "kötü" },
  ]);
  // With spaces around the asterisk it is not italic: "3 * 4 * 5".
  assert.deepEqual(parseInline("3 * 4 * 5"), [{ type: "text", text: "3 * 4 * 5" }]);
  assert.deepEqual(parseInline("<script>"), [{ type: "text", text: "<script>" }]);
  for (const good of ["https://a.b", "http://a.b", "mailto:a@b.c", "tel:+90", "/iletisim", "#sss"]) {
    assert.equal(safeHref(good), good, good);
  }
  for (const bad of ["javascript:x", "data:text/html,x", "//kotu.com", "vbscript:x", "kotu.com"]) {
    assert.equal(safeHref(bad), null, bad);
  }
});

test("new post: with the post mark and the given blocks, between the shared blocks", () => {
  const s = page.addPage(site(), {
    title: "Üçüncü",
    slug: "ucuncu",
    addToMenu: false,
    post: { date: "2026-05-01" },
    nodes: [{ id: "ph", type: "PostHeader", props: {} }, { id: "ar", type: "Article", props: { body: "x" } }],
  });
  const y = s.pages.at(-1);
  assert.deepEqual(y.post, { date: "2026-05-01" });
  assert.deepEqual(
    y.nodes.map((n) => n.id),
    ["ust", "ph", "ar"],
  );
  assert.doesNotThrow(() => parseSite(s));
  assert.equal(postSummaries(s.pages)[0].slug, "ucuncu");
});

test("the post mark can be added and removed; the page and its blocks stay in place", () => {
  let s = page.updatePage(site(), "hakkimizda", { post: { date: "2026-02-02" } });
  assert.deepEqual(s.pages[2].post, { date: "2026-02-02" });
  s = page.updatePage(s, "hakkimizda", { post: undefined });
  assert.equal("post" in s.pages[2], false);
  // Changing only the name does not touch the post mark.
  s = page.updatePage(s, "yeni", { title: "Yeni başlık" });
  assert.deepEqual(s.pages[3].post, { date: "2026-03-14" });
});

test("schema: a post with a broken date is not read", () => {
  const s = site();
  assert.doesNotThrow(() => parseSite(s));
  for (const bad of ["2026-3-14", "2026-13-01", "14.03.2026", ""]) {
    s.pages[1].post = { date: bad };
    assert.throws(() => parseSite(s), undefined, bad);
  }
});

test("a post's share image: its own image, otherwise its cover (if not SVG), otherwise the site's", () => {
  const s = site();
  s.meta.ogImage = "/site.png";
  const updated = s.pages[3];
  assert.equal(page.pageImage(s, updated), "/kapak.webp");
  assert.equal(page.pageImage(s, { ...updated, ogImage: "/ozel.png" }), "/ozel.png");
  assert.equal(page.pageImage(s, { ...updated, nodes: withCover("/cizim.svg") }), "/site.png");
  // On a page that is not a post, the cover is not used even if there is a "Post header" block.
  assert.equal(page.pageImage(s, { ...updated, post: undefined }), "/site.png");
});
