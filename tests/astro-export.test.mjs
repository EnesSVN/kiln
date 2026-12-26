import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { TARGETS, buildProjectFiles } from "../lib/export-core.mjs";
import { FONT_CATALOG } from "../lib/font-catalog.mjs";
import * as bundle from "../generated/files.mjs";
import { shippedLib } from "../scripts/shipped-files.mjs";
import { commentUnits, commentKind } from "../scripts/comments.mjs";

/**
 * The Astro output: file list, packages, islands, fonts and languages.
 * The real build and the HTML check are in `verify-export.mjs --astro`.
 */

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const astro = (site) => buildProjectFiles(site, bundle, { target: "astro" });

const kepenk = read("../data/demos/kepenk.json");
const garden = read("../data/demos/bahce.json");
const mimarlik = read("../data/demos/mimarlik.json");
const landing = read("../data/landing.json");
const fixture = read("./fixtures/custom-block.json");

test("output kinds: next and astro; an unknown kind stops with a clear error", () => {
  assert.deepEqual(TARGETS, ["next", "astro"]);
  assert.throws(() => buildProjectFiles(kepenk, bundle, { target: "vue" }), /unknown output kind: vue/);
  // With no option given, Next as before.
  assert.ok(buildProjectFiles(kepenk, bundle).files["next.config.mjs"]);
});

test("astro skeleton: no Next files, the Astro files in place", () => {
  const { files } = astro(kepenk);
  for (const f of [
    "astro.config.mjs",
    "tsconfig.json",
    "package.json",
    ".env.example",
    ".gitignore",
    "README.md",
    "src/content.ts",
    "src/layouts/Layout.astro",
    "src/components/Blocks.astro",
    "src/pages/index.astro",
    "src/pages/sitemap.xml.ts",
    "src/pages/robots.txt.ts",
    "src/pages/manifest.webmanifest.ts",
    "src/styles/globals.css",
    "src/styles/tokens.css",
    "content/site.json",
    "public/favicon.svg",
  ]) {
    assert.ok(files[f], `${f} is not in the output`);
  }
  for (const f of Object.keys(files)) {
    assert.ok(!f.startsWith("app/"), `${f}: the Astro output must have no app/`);
    assert.ok(!f.endsWith(".tpl"), `${f}: a template extension was left`);
    assert.doesNotMatch(files[f], /\{\{\w+\}\}/, `${f}: an unfilled placeholder`);
    assert.doesNotMatch(files[f], /from ["']next(\/|["'])/, `${f}: next import ediyor`);
  }
  assert.ok(!files["next.config.mjs"]);
  assert.ok(!files["lib/render.tsx"], "render.tsx only in Next");
});

test("astro lib list: as much as the blocks and templates ask for", () => {
  assert.deepEqual(bundle.SHIPPED_LIB_ASTRO, shippedLib(undefined, "astro"));
  assert.ok(!bundle.SHIPPED_LIB_ASTRO.includes("lib/render.tsx"));
  assert.ok(bundle.SHIPPED_LIB_ASTRO.includes("lib/posts.ts"), "the pages use the post list");
  const { files } = astro(kepenk);
  for (const f of bundle.SHIPPED_LIB_ASTRO) assert.ok(files[f], `${f} is not in the output`);
  const { SHIPPED_LIB_ASTRO, ...old } = bundle;
  assert.throws(() => buildProjectFiles(kepenk, old, { target: "astro" }));
});

test("packages: no next, astro and the tailwind vite plugin present, versions pinned", () => {
  const pkg = JSON.parse(astro(kepenk).files["package.json"]);
  assert.equal(pkg.type, "module");
  assert.deepEqual(pkg.scripts, { dev: "astro dev", build: "astro build", check: "node scripts/check.mjs", preview: "astro preview" });
  assert.ok(!pkg.dependencies.next);
  for (const p of ["astro", "@astrojs/react", "@tailwindcss/vite", "react", "react-dom", "tailwindcss"]) {
    assert.match(pkg.dependencies[p] ?? "", /^\^\d/, `${p} has no version`);
  }
  // Tailwind's vite plugin must be the same version as tailwind.
  assert.equal(pkg.dependencies["@tailwindcss/vite"], pkg.dependencies.tailwindcss);
  assert.ok(pkg.devDependencies.typescript);
});

test("multiple pages: the [slug] route only if there are sub-pages", () => {
  assert.ok(!astro(kepenk).files["src/pages/[slug].astro"]);
  const { files } = astro(mimarlik);
  assert.match(files["src/pages/[slug].astro"], /getStaticPaths/);
  const site = JSON.parse(files["content/site.json"]);
  assert.ok(site.pages.length > 1);
});

test("islands: Carousel is drawn with client:visible only if used", () => {
  // The comments mention the island; what is checked is the template body
  // after the frontmatter, and the import lines.
  const body = (src) => src.slice(src.indexOf("---", 3) + 3);
  const plain = astro(kepenk).files["src/components/Blocks.astro"];
  assert.doesNotMatch(body(plain), /client:/);
  assert.doesNotMatch(plain, /import \{ Carousel \}/);
  const gallery = astro(garden).files["src/components/Blocks.astro"];
  assert.match(gallery, /import \{ Carousel \} from "@\/blocks\/Carousel\/Carousel";/);
  assert.match(gallery, /n\.type === "Carousel" \? <Carousel [^\n]*client:visible \/>/);
});

test("fonts: Astro fonts API, latin-ext and the weight range", () => {
  const { files } = astro(kepenk);
  const config = files["astro.config.mjs"];
  assert.match(config, /fontProviders\.google\(\)/);
  const subsets = [...config.matchAll(/subsets: (\[[^\]]*\])/g)].map((m) => m[1]);
  assert.ok(subsets.length > 0);
  for (const a of subsets) assert.equal(a, '["latin", "latin-ext"]');
  // Without weights Astro downloads only 400; bold headings become faux bold.
  const weights = [...config.matchAll(/weights: \["([^"]+)"\]/g)].map((m) => m[1]);
  assert.equal(weights.length, subsets.length);
  for (const w of weights) assert.match(w, /^\d{3,4} \d{3,4}$/);
  assert.match(files["src/layouts/Layout.astro"], /<Font cssVariable="--font-heading"/);
  // Every font in the catalog has a range.
  for (const [name, f] of Object.entries(FONT_CATALOG)) assert.match(f.weights ?? "", /^\d+ \d+$/, name);
});

test("custom blocks are under blocks/Custom in the Astro output too", () => {
  const { files } = astro(fixture);
  for (const { name } of fixture.custom) {
    assert.ok(files[`blocks/Custom/${name}.tsx`], `${name} missing`);
  }
  assert.match(files["blocks/index.ts"], /Custom\//);
});

test("English site: the Astro files' comments and the README are English", () => {
  const { files } = astro(landing);
  assert.match(files["README.md"], /## Running it/);
  for (const f of ["src/layouts/Layout.astro", "src/components/Blocks.astro", "src/content.ts", "astro.config.mjs"]) {
    assert.doesNotMatch(files[f], /[ğşıİçö]/, `${f} carries Turkish comments`);
  }
  const tr = astro(kepenk).files["README.md"];
  assert.match(tr, /## Çalıştırma/);
});

test("comment translation in .astro sees only the frontmatter comments", () => {
  assert.equal(commentKind("src/layouts/Layout.astro"), "astro");
  const src = `---
// frontmatter comment
const a = 1;
---
<!-- template comment -->
<p>{a}</p>
`;
  const units = commentUnits(src, "x.astro");
  assert.equal(units.length, 1);
  assert.match(units[0].text, /frontmatter comment/);
  assert.equal(src.slice(units[0].start, units[0].end), "// frontmatter comment");
  assert.deepEqual(commentUnits("<p>yalnızca şablon</p>", "y.astro"), []);
});

test("bilingual astro: the second language's pages are in their own folder; Layout renders lang and hreflang", () => {
  const bilingual = read("./fixtures/bilingual.json");
  const { files } = astro(bilingual);
  for (const f of ["src/pages/index.astro", "src/pages/[slug].astro", "src/pages/en/index.astro", "src/pages/en/[slug].astro"]) {
    assert.ok(files[f], `${f} missing`);
  }
  assert.match(files["src/pages/en/index.astro"], /pageBySlug\("en"\)/);
  assert.match(files["src/pages/en/[slug].astro"], /routeParams\("en"\)/);
  // The primary language's files are the same as on a one-language site: no language parameter.
  assert.match(files["src/pages/[slug].astro"], /routeParams\(\)/);
  assert.match(files["src/layouts/Layout.astro"], /hreflang/);
  assert.match(files["src/content.ts"], /const altLang/);
});
