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

test("the exported file list matches the snapshot", () => {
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
    "The output's file list changed. If you did it on purpose: KILN_SNAPSHOT=1 npm test",
  );
});

test("the shared lib list comes from the bundle and every file is in the output", () => {
  assert.ok(bundle.SHIPPED_LIB.includes("lib/scale.mjs"));
  assert.ok(!bundle.SHIPPED_LIB.includes("lib/schema.ts"), "the schema with zod must not go into the output");
  assert.ok(!bundle.SHIPPED_LIB.includes("lib/tokens.ts"), "an unused file must not go");
  const { files } = buildProjectFiles(EXAMPLES["landing (en)"], bundle);
  for (const f of bundle.SHIPPED_LIB) assert.ok(files[f], `${f} is not in the output`);
});

test("if the bundle carries no SHIPPED_LIB, the export stops with a clear error", () => {
  const { SHIPPED_LIB, ...old } = bundle;
  assert.throws(() => buildProjectFiles(EXAMPLES["landing (en)"], old), /SHIPPED_LIB/);
});

test("the scale from one source: schema, responsive and export use the same steps", () => {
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

test("M8: the export stops on a reserved or repeated page address", () => {
  for (const slug of ["index", "404"]) {
    const site = JSON.parse(JSON.stringify(EXAMPLES["landing (en)"]));
    site.pages.push({ slug, title: "x", nodes: [] });
    assert.throws(() => buildProjectFiles(site, bundle, { target: "astro" }), /page addresses cannot be used/);
  }
  const pad2 = JSON.parse(JSON.stringify(EXAMPLES["landing (en)"]));
  pad2.pages.push({ slug: "a", title: "a", nodes: [] }, { slug: "a", title: "b", nodes: [] });
  assert.throws(() => buildProjectFiles(pad2, bundle), /pageSlugTaken/);
});

test("the export stops on an image reference that cannot be brought back", () => {
  const site = JSON.parse(JSON.stringify(EXAMPLES["landing (en)"]));
  const withImage = site.pages[0].nodes.find((n) => JSON.stringify(n.props).includes('"src"'));
  assert.ok(withImage, "the sample must have a block with an image");
  const write = (v) => {
    if (Array.isArray(v)) return v.forEach(write);
    if (!v || typeof v !== "object") return;
    if (typeof v.src === "string") v.src = "kiln-img:abc";
    Object.values(v).forEach(write);
  };
  write(withImage.props);
  assert.throws(() => buildProjectFiles(site, bundle), /1 images could not be brought back from browser storage/);
});

/** A one-page sample: only kepenk's home page, with pages added if needed. */
const clone = (name) => JSON.parse(JSON.stringify(EXAMPLES[name]));

test("multi-page site: every page its own route, content in content/site.json, each post a file of its own", () => {
  const site = clone("demos/mimarlik (çok sayfa)");
  const { files } = buildProjectFiles(site, bundle);
  assert.ok(files["app/[slug]/page.tsx"], "no sub-page route");
  assert.ok(files["app/[slug]/opengraph-image.tsx"], "sub-pages have no share card");
  assert.ok(files["app/content.ts"]);
  assert.ok(!files["content/page.json"], "the old content file must not be written");
  const content = JSON.parse(files["content/site.json"]);
  assert.deepEqual(content.pages.map((p) => p.slug), ["", "studyo", "surec", "yazilar", "iletisim", "kvkk"]);
  // The blog is a collection: one file per post, holding the page without its slug.
  assert.deepEqual(
    content.collections.find((c) => c.kind === "posts"),
    { name: "blog", label: "Blog", kind: "posts", fields: [] },
  );
  for (const slug of ["kucuk-daire", "tadilat-ruhsati", "dogal-isik"]) {
    const { slug: _, ...page } = site.pages.find((p) => p.slug === slug);
    assert.deepEqual(JSON.parse(files[`content/collections/blog/${slug}.json`]), page, slug);
  }
  assert.match(files["app/content.ts"], /function postPages\(\): Page\[\]/);
  // The README lists pages with their addresses, and says where the posts are.
  assert.match(files["README.md"], /`\/studyo`/);
  assert.doesNotMatch(files["README.md"], /`\/kucuk-daire`/);
  assert.match(files["README.md"], /Blog yazıları bir koleksiyondur: .*\n`content\/collections\/blog\/<adres>\.json`/);
  // The blog blocks and the post helpers are in the output.
  for (const f of ["blocks/Blog/BlogList.tsx", "blocks/Blog/PostHeader.tsx", "blocks/Blog/Article.tsx", "lib/posts.ts", "lib/rich-text.ts"]) {
    assert.ok(files[f], f);
  }
});

test("a one-page site gets no [slug] route", () => {
  const { files } = buildProjectFiles(clone("demos/kepenk"), bundle);
  assert.ok(!files["app/[slug]/page.tsx"]);
  assert.ok(!files["app/[slug]/opengraph-image.tsx"]);
  assert.ok(files["app/og-card.tsx"], "the card design is needed for the home page's card too");
  assert.ok(files["content/site.json"]);
  assert.ok(!files["README.md"].includes("[slug]"));
  assert.ok(!files["README.md"].includes("Blog yazısı"), "no blog note on a site without posts");
});

test("M27: the README's add-a-page instructions only in a project with the route", () => {
  const toEnglish = (site) => ({ ...site, meta: { ...site.meta, lang: "en" } });
  for (const target of ["next", "astro"]) {
    const singleLine = buildProjectFiles(clone("demos/kepenk"), bundle, { target }).files["README.md"];
    assert.doesNotMatch(singleLine, /listeye bir kayıt daha yazın/, `${target}: no instructions leading to a 404 on a single page`);
    assert.match(singleLine, /tek sayfa olarak indirildi/);
    assert.match(singleLine, /kurduğunuz editörde içe aktarın/);

    const singleEn = buildProjectFiles(toEnglish(clone("demos/kepenk")), bundle, { target }).files["README.md"];
    assert.doesNotMatch(singleEn, /add another entry to the list/);
    assert.match(singleEn, /downloaded with a single page/);
    const section = singleEn.slice(singleEn.indexOf("## Changing the content"), singleEn.indexOf("## Changing the colors"));
    assert.doesNotMatch(section, /[çğıöşüÇĞİÖŞÜ]/, "no Turkish letters in the English note");

    const multi = buildProjectFiles(clone("demos/mimarlik (çok sayfa)"), bundle, { target }).files["README.md"];
    assert.match(multi, /listeye bir kayıt daha yazın/, `${target}: the instructions are there on multiple pages`);
    assert.doesNotMatch(multi, /tek sayfa olarak indirildi/);
    for (const r of [singleLine, singleEn, multi]) assert.doesNotMatch(r, /\{\{addPageNote\}\}/);
  }
});

test("the page's share image is carried into the zip if it is a local file", () => {
  const site = clone("demos/mimarlik (çok sayfa)");
  site.pages[1].ogImage = "/demo/mimari-1.svg";
  assert.ok(collectLocalAssets(site).includes("/demo/mimari-1.svg"));
});

test("an old one-page site (version 1) produces the same project", () => {
  const updated = clone("demos/kepenk");
  const { pages, ...max } = updated;
  const old = { ...max, version: 1, nodes: pages[0].nodes };
  const a = buildProjectFiles(updated, bundle).files;
  const b = buildProjectFiles(old, bundle).files;
  assert.deepEqual(Object.keys(b).sort(), Object.keys(a).sort());
  assert.equal(b["content/site.json"], a["content/site.json"]);
});

test("an empty page stops the export, by name", () => {
  const site = clone("demos/mimarlik (çok sayfa)");
  site.pages[2].nodes = [];
  assert.throws(() => buildProjectFiles(site, bundle), /\/surec/);
});

test("the blocks on sub-pages go into the output too", () => {
  const site = clone("demos/kepenk");
  site.pages.push({
    slug: "fiyatlar",
    title: "Fiyatlar",
    nodes: [{ id: "p1", type: "PriceList", props: { title: "Fiyatlar", items: [] } }],
  });
  const { files } = buildProjectFiles(site, bundle);
  assert.ok(
    Object.keys(files).some((f) => f.startsWith("blocks/PriceList/")),
    "a block used only on a sub-page is not in the output",
  );
});

/*
  A site with special characters: quotes, backticks, backslashes, ${…} and
  </script> in the title; a line break and U+2028 in the description. The
  generated TS files must be free of syntax errors in the compiler's eyes
  and the values must be carried over as they are (M1, M22).
*/
test("a title and description with special characters do not break the generated Next code (M1)", async () => {
  const ts = (await import("typescript")).default;
  const site = read("./fixtures/custom-characters.json");
  const { files } = buildProjectFiles(site, bundle);
  const paths = ["app/layout.tsx", "app/manifest.ts", "app/og-card.tsx", "app/opengraph-image.tsx"];
  for (const path of paths) {
    assert.ok(files[path], `${path} was not produced`);
    const result = ts.transpileModule(files[path], {
      fileName: path,
      reportDiagnostics: true,
      compilerOptions: { jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.ES2022 },
    });
    const errors = (result.diagnostics ?? []).map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n"));
    assert.deepEqual(errors, [], `${path} has a syntax error`);
  }
  assert.ok(files["app/manifest.ts"].includes(`name: ${JSON.stringify(site.meta.title)}`));
  assert.ok(files["app/manifest.ts"].includes(`description: ${JSON.stringify(site.meta.description)}`));
  assert.ok(files["app/opengraph-image.tsx"].includes(`alt = ${JSON.stringify(site.meta.title)}`));
});

test("an invalid theme colour and font stack are rejected in the export with a clear error (M18, M32)", () => {
  const base = read("../data/demos/kepenk.json");
  const withColor = (k, v) => ({ ...base, tokens: { ...base.tokens, colors: { ...base.tokens.colors, [k]: v } } });
  for (const [k, v] of [
    ["primaryFg", '#fff"/><script>alert(1)</script><x a="'],
    ["bg", "white"],
    ["primary", "red;} body{display:none"],
  ]) {
    assert.throws(() => buildProjectFiles(withColor(k, v), bundle), /invalid theme values[\s\S]*color/, `${k}=${v}`);
  }
  const withFont = { ...base, tokens: { ...base.tokens, font: { heading: "Inter; } body { display:none", body: "inter" } } };
  assert.throws(() => buildProjectFiles(withFont, bundle), /font heading/);
});

test("a prototype name is not taken for the font catalog (M48)", () => {
  const base = read("../data/demos/kepenk.json");
  const site = { ...base, tokens: { ...base.tokens, font: { heading: "constructor", body: "toString" } } };
  const { files } = buildProjectFiles(site, bundle);
  assert.ok(!files["app/layout.tsx"].includes("undefined("), "a name outside the catalog must not turn into a next/font call");
  assert.match(files["app/tokens.css"], /--font-heading: constructor;/);
});

test("M11: the publish address entered in the editor is formatted; an invalid address falls back to the placeholder", () => {
  assert.equal(siteUrl("ornek.com"), "https://ornek.com");
  assert.equal(siteUrl(" https://Ornek.com/ "), "https://ornek.com");
  assert.equal(siteUrl("http://localhost:3000"), "http://localhost:3000");
  for (const bad of ["", "  ", undefined, "ornek", "https://ornek.com/blog", "https://ornek.com/?a=1", "javascript:alert(1)", "ftp://ornek.com", "https://a b.com"]) {
    assert.equal(siteUrl(bad), null, String(bad));
  }
});

test("M11: the publish address is written into the Next and Astro output, .env.example and the README", () => {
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

test("M11 · M39: the generated site-url.ts ignores an empty value, gives a clear error when invalid and warns on the placeholder", async () => {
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

test("M15: LocalBusiness is not rendered while the business name is empty, and is rendered with the name (Next and Astro)", async () => {
  const ts = (await import("typescript")).default;
  const site = read("../data/demos/kepenk.json");
  // Runs localBusinessJsonLd from the generated file on its own; the meta
  // given as data is used.
  const jsonLd = (target, path, business) => {
    const sourceText = buildProjectFiles(site, bundle, { target }).files[path];
    const body = sourceText.match(/function localBusinessJsonLd\(\)[^{]*\{[\s\S]*?\n\}/)?.[0];
    assert.ok(body, `${path}: localBusinessJsonLd not found`);
    const code = ts.transpileModule(body, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
    return new Function("data", `${code}\nreturn localBusinessJsonLd();`)({ meta: { business } });
  };
  for (const [target, path] of [
    ["next", "app/layout.tsx"],
    ["astro", "src/content.ts"],
  ]) {
    assert.equal(jsonLd(target, path, undefined), null, path);
    assert.equal(jsonLd(target, path, { name: "", phone: "0212 555 00 00" }), null, `${path}: no name`);
    assert.equal(jsonLd(target, path, { name: "  ", address: "Kadıköy" }), null, `${path}: blank name`);
    const full = jsonLd(target, path, { name: "Demir Kepenk", phone: "0212 555 00 00" });
    assert.equal(full.name, "Demir Kepenk", path);
    assert.equal(full.telephone, "0212 555 00 00", path);
  }
});
