import assert from "node:assert/strict";
import test from "node:test";
import { externalizeImages } from "../lib/export-core.mjs";

/**
 * Bringing a downloaded project back into the editor (lib/import-core.ts).
 *
 * The real claim is the round trip: images the export put under
 * public/images/ must come back from the zip as EXACTLY the data URI they
 * were in the studio.
 */
const core = await import("../.test-build/lib/import-core.js");

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
const WEBP = "UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==";

const site = (nodes, meta = {}) => ({
  id: "s1",
  version: 2,
  meta: { title: "Deneme", description: "", lang: "en", ...meta },
  tokens: {
    colors: { bg: "#fff", fg: "#000", muted: "#666", primary: "#000", primaryFg: "#fff", border: "#eee" },
    font: { heading: "inter", body: "inter" },
    scale: { h1: 65, h2: 33, h3: 21, body: 17 },
    radius: 8,
    spacing: "normal",
  },
  pages: [{ slug: "", title: "Home", nodes }],
});

/** The old one-page format (version 1): the page.json of old downloaded projects. */
const legacySite = (nodes) => {
  const { pages, ...max } = site(nodes);
  return { ...max, version: 1, nodes };
};

const BLOCKS = ["HeroSplit", "Gallery", "CTA"];

test("images the export extracted are embedded back from the zip exactly", () => {
  const original = site(
    [
      {
        id: "h",
        type: "HeroSplit",
        props: {
          title: "Merhaba",
          image: {
            src: `data:image/webp;base64,${WEBP}`,
            alt: "kapak",
            sources: [{ w: 400, src: `data:image/png;base64,${PNG}` }],
          },
        },
      },
    ],
    { ogImage: `data:image/png;base64,${PNG}` },
  );

  // Export: images to files, paths in site.json.
  const { site: externalized, assets } = externalizeImages(original);
  assert.ok(externalized.pages[0].nodes[0].props.image.src.startsWith("/images/"));

  // The zip's public/images/* -> a "/images/*" map.
  const files = new Map(
    Object.entries(assets).map(([path, b64]) => [path.slice("public".length), b64]),
  );
  const back = core.embedImages(core.validateSite(externalized, BLOCKS), files);

  assert.deepEqual(back.missing, []);
  assert.equal(back.embeddedCount, 3);
  assert.deepEqual(back.site.pages, original.pages);
  assert.equal(back.site.meta.ogImage, original.meta.ogImage);
});

test("with only site.json given, missing images are listed and the site still opens", () => {
  const s = site([
    { id: "g", type: "Gallery", props: { images: [{ src: "/images/a.webp", alt: "a" }, { src: "/images/a.webp", alt: "a" }] } },
    { id: "c", type: "CTA", props: { title: "Ara", image: { src: "/demo/kepenk.svg", alt: "x" } } },
  ]);
  const back = core.embedImages(core.validateSite(s, BLOCKS), new Map());
  assert.deepEqual(back.missing, ["/images/a.webp"]);
  assert.equal(back.embeddedCount, 0);
  // The studio's own public/ files (/demo/…) stay as they are.
  assert.equal(back.site.pages[0].nodes[1].props.image.src, "/demo/kepenk.svg");
});

test("an old one-page page.json (version 1) opens as the home page", () => {
  const nodes = [{ id: "c", type: "CTA", props: { title: "Ara" } }];
  const back = core.validateSite(legacySite(nodes), BLOCKS);
  assert.equal(back.version, 3);
  assert.deepEqual(back.pages, [{ slug: "", title: "Home", nodes }]);
});

test("an unknown block type is kept, on whatever page it is", () => {
  const s = site([{ id: "c", type: "CTA", props: { title: "Ara" } }]);
  s.pages.push({ slug: "hakkimizda", title: "Hakkımızda", nodes: [{ id: "x", type: "Pricing2", props: { plans: [1] } }] });
  const opened = core.validateSite(s, BLOCKS);
  assert.deepEqual(opened.pages[1].nodes, [{ id: "x", type: "Pricing2", props: { plans: [1] } }]);
  assert.deepEqual(core.foreignTypes(opened, BLOCKS), ["Pricing2"]);
});

test("a type name that would be found on any object is still rejected by name", () => {
  for (const type of ["constructor", "toString", "__proto__", "a b"]) {
    assert.throws(
      () => core.validateSite(site([{ id: "x", type, props: {} }]), BLOCKS),
      (err) => err.key === "importUnknownBlocks" && err.detail === type,
      type,
    );
  }
});

test("a file not matching the schema is rejected with a readable problem", () => {
  const s = site([]);
  s.meta.title = 42;
  assert.throws(
    () => core.validateSite(s, BLOCKS),
    (err) => err.key === "importSchema" && err.detail.startsWith("meta.title"),
  );
});

test("M5: a title and description over the limit do not take the site down, they are trimmed", () => {
  const s = site([]);
  s.meta.title = "x".repeat(70);
  s.meta.description = "y".repeat(200);
  s.pages[0].title = "z".repeat(61);
  const readCache = core.validateSite(s, BLOCKS);
  assert.equal(readCache.meta.title, "x".repeat(60));
  assert.equal(readCache.meta.description.length, 160);
  assert.equal(readCache.pages[0].title.length, 60);
  // An emoji (two UTF-16 units) is not split in the middle at the limit.
  s.meta.title = `${"x".repeat(59)}😀`;
  assert.equal(core.validateSite(s, BLOCKS).meta.title, "x".repeat(59));
});

test("project root: a direct zip and a recompressed folder", () => {
  assert.deepEqual(core.projectRoot(["package.json", "content/site.json"]), {
    root: "",
    file: "content/site.json",
  });
  assert.deepEqual(
    core.projectRoot([
      "kepenk/node_modules/x/content/site.json",
      "kepenk/content/site.json",
      "kepenk/public/images/a.webp",
    ]),
    { root: "kepenk/", file: "content/site.json" },
  );
  assert.equal(core.projectRoot(["README.md"]), null);
});

test("project root: an old zip's content/page.json is found too; if both exist, site.json", () => {
  assert.deepEqual(core.projectRoot(["package.json", "content/page.json"]), {
    root: "",
    file: "content/page.json",
  });
  assert.deepEqual(core.projectRoot(["content/page.json", "content/site.json"]), {
    root: "",
    file: "content/site.json",
  });
});

test("if a record with the same id exists, the site opens as a copy", () => {
  const s = site([]);
  assert.equal(core.assignIds(s, ["baska"], () => "yeni").id, "s1");
  assert.equal(core.assignIds(s, ["s1"], () => "yeni").id, "yeni");
});

test("M55: only the images used on the site are unpacked from the zip", () => {
  const raw = site([
    { id: "h", type: "HeroSplit", props: { image: { src: "/images/a.webp", alt: "A" } } },
    { id: "g", type: "Gallery", props: { items: [{ image: { src: "/images/b.png" } }, { image: { src: "https://x/y.png" } }] } },
  ]);
  raw.pages[0].ogImage = "/images/c.webp";
  // An "/images/" string outside an image field is not an image (M49).
  raw.pages[0].nodes.push({ id: "c", type: "CTA", props: { primary: { label: "Broşür", href: "/images/brosur.pdf" } } });
  const once = JSON.stringify(raw);
  assert.deepEqual([...core.usedImages(raw)].sort(), ["/images/a.webp", "/images/b.png", "/images/c.webp"]);
  // The input did not change; empty or odd input gives no error.
  assert.equal(JSON.stringify(raw), once);
  assert.equal(core.usedImages(null).size, 0);
  assert.equal(core.usedImages("/images/x.png").size, 0);
  // The limits are sensible and cannot be changed.
  assert.ok(Object.isFrozen(core.ZIP_LIMIT));
  assert.ok(core.ZIP_LIMIT.open >= core.ZIP_LIMIT.size);
});

test("an image in a collection entry comes back from the zip too", () => {
  const original = {
    ...site([{ id: "c", type: "CTA", props: { title: "x" } }]),
    collections: [
      {
        name: "team",
        label: "Team",
        fields: [
          { key: "name", label: "Name", type: "text" },
          { key: "photo", label: "Photo", type: "image" },
        ],
        entries: [{ slug: "ada", data: { name: "Ada", photo: { src: `data:image/png;base64,${PNG}`, alt: "Ada" } } }],
      },
    ],
  };
  const { site: externalized, assets } = externalizeImages(original);
  assert.ok(externalized.collections[0].entries[0].data.photo.src.startsWith("/images/"));
  const files = new Map(Object.entries(assets).map(([path, b64]) => [path.slice("public".length), b64]));
  const back = core.embedImages(core.validateSite(externalized, BLOCKS), files);
  assert.deepEqual(back.missing, []);
  assert.deepEqual(back.site.collections, original.collections);
});

test("a text field named src in a collection entry is text, not an image", () => {
  const raw = {
    ...site([{ id: "c", type: "CTA", props: { title: "x" } }]),
    collections: [
      {
        name: "menu",
        label: "Menu",
        fields: [
          { key: "title", label: "Title", type: "text" },
          { key: "src", label: "Source", type: "text" },
        ],
        entries: [{ slug: "pdf", data: { title: "Menu", src: "/images/menu.pdf" } }],
      },
    ],
  };
  const back = core.embedImages(core.validateSite(raw, BLOCKS), new Map([["/images/menu.pdf", "AAAA"]]));
  assert.deepEqual(back.missing, []);
  assert.equal(back.site.collections[0].entries[0].data.src, "/images/menu.pdf");
});
