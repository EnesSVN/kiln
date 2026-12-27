import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { TARGETS, buildProjectFiles } from "../lib/export-core.mjs";
import * as bundle from "../generated/files.mjs";

/**
 * `npm run check` in the downloaded project: content/site.json against
 * content/site.schema.json, with no studio and no dependencies. Each case
 * writes a real export to a temporary folder, breaks the content the way a
 * hand edit or a merge would, and runs the project's own script.
 */
const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));

function exportTo(site, target = "next") {
  const dir = mkdtempSync(join(tmpdir(), "content-check-"));
  const { files, assets } = buildProjectFiles(site, bundle, { target });
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
  for (const [path, content] of Object.entries(assets)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), Buffer.from(content, "base64"));
  }
  return dir;
}

function check(dir) {
  const r = spawnSync(process.execPath, ["scripts/check.mjs"], { cwd: dir, encoding: "utf8" });
  // eslint-disable-next-line no-control-regex
  return { code: r.status, out: (r.stdout + r.stderr).replace(/\x1b\[\d+m/g, "") };
}

function withContent(dir, edit) {
  const path = join(dir, "content/site.json");
  writeFileSync(path, edit(readFileSync(path, "utf8")));
}

function withSite(dir, edit) {
  withContent(dir, (text) => {
    const site = JSON.parse(text);
    edit(site);
    return JSON.stringify(site, null, 2) + "\n";
  });
}

const sites = [
  "../data/landing.json",
  "../data/landing-tr.json",
  ...readdirSync(new URL("../data/demos", import.meta.url)).map((n) => `../data/demos/${n}`),
  ...readdirSync(new URL("./fixtures", import.meta.url)).map((n) => `./fixtures/${n}`),
];

for (const path of sites) {
  for (const target of TARGETS) {
    test(`check passes on the untouched ${target} export of ${path}`, () => {
      const dir = exportTo(read(path), target);
      try {
        const r = check(dir);
        assert.equal(r.code, 0, r.out);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });
  }
}

/** A Turkish demo with an English variant: the messages follow the site's language. */
const demo = () => read("../data/demos/kepenk.json");
const english = () => ({ ...demo(), meta: { ...demo().meta, lang: "en" } });

function failing(site, edit, ...expected) {
  const dir = exportTo(site);
  try {
    edit(dir);
    const r = check(dir);
    assert.equal(r.code, 1, r.out);
    for (const e of expected) assert.match(r.out, e);
    return r.out;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("a merge conflict is named with its line", () => {
  failing(
    english(),
    (dir) => withContent(dir, (t) => t.replace(/\n/, "\n<<<<<<< HEAD\n")),
    /line 2 has a git merge conflict marker/,
  );
});

test("a syntax error is named with its line and column", () => {
  failing(
    english(),
    (dir) => withContent(dir, (t) => t.replace(/",\n/, '"\n')),
    /not valid JSON at line \d+, column \d+/,
  );
});

test("a wrong prop type names the page, the block and the line", () => {
  failing(
    english(),
    (dir) =>
      withSite(dir, (s) => {
        const node = s.pages[0].nodes.find((n) => typeof n.props.title === "string");
        node.props.title = 42;
      }),
    /pages\[0\] "[^"]+" › \w+ \([^)]+\) › title \(line \d+\): expected text, found a whole number/,
  );
});

test("a value outside a block's options is named with the options", () => {
  failing(
    english(),
    (dir) =>
      withSite(dir, (s) => {
        const node = s.pages[0].nodes.find((n) => n.props.animation);
        node.props.animation.trigger = "hover";
      }),
    /trigger \(line \d+\): must be one of "load", "scroll"/,
  );
});

test("a block type the project does not have is named, with the ones it has", () => {
  failing(
    english(),
    (dir) => withSite(dir, (s) => s.pages[0].nodes.push({ id: "x1", type: "Hero", props: {} })),
    /the block type "Hero" is not in this project \(its blocks: .*HeroSplit/,
  );
});

test("page rules: one home page, unique and valid addresses, real translations", () => {
  failing(
    english(),
    (dir) =>
      withSite(dir, (s) => {
        s.pages.push({ slug: "", title: "Second home", nodes: [] });
        s.pages.push({ slug: "About Us", title: "About", nodes: [] });
        s.pages.push({ slug: "sitemap", title: "Map", nodes: [] });
        s.pages.push({ slug: "faq", title: "FAQ", nodes: [], translationOf: "nowhere" });
      }),
    /exactly one home page/,
    /"About Us" may only hold lowercase letters/,
    /"sitemap" is reserved/,
    /translates "nowhere"/,
  );
});

test("a missing local image and a repeated block id are errors", () => {
  failing(
    english(),
    (dir) =>
      withSite(dir, (s) => {
        const nodes = s.pages[0].nodes;
        const withImage = nodes.find((n) => n.props.image?.src);
        withImage.props.image.src = "/images/not-there.jpg";
        nodes.push({ ...nodes[nodes.length - 1] });
      }),
    /the file public\/images\/not-there\.jpg does not exist/,
    /the block id "[^"]+" is used twice on this page/,
  );
});

test("an unknown field and a link to a missing page are warnings, not failures", () => {
  const dir = exportTo(english());
  try {
    withSite(dir, (s) => {
      const node = s.pages[0].nodes[0];
      node.props.titel = "typo";
      node.props.href = "/no-such-page";
    });
    const r = check(dir);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /"titel" is not a field of this block/);
    assert.match(r.out, /valid \(\d+ warnings\)/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a Turkish site gets Turkish messages", () => {
  failing(
    demo(),
    (dir) =>
      withSite(dir, (s) => {
        s.pages[0].nodes.find((n) => typeof n.props.title === "string").props.title = 1;
      }),
    /tam sayı bulundu/,
    /\d+\. satır/,
  );
});

test("the schema lists only the blocks the project has", () => {
  const site = demo();
  const { files } = buildProjectFiles(site, bundle);
  const schema = JSON.parse(files["content/site.schema.json"]);
  const blocks = Object.keys(schema.$defs).filter((k) => k.startsWith("block-")).map((k) => k.slice(6)).sort();
  const used = [...new Set(site.pages.flatMap((p) => p.nodes.map((n) => n.type)))].sort();
  assert.deepEqual(blocks, used);
  assert.match(files["package.json"], /"check": "node scripts\/check\.mjs"/);
});

test("collection entries are checked against their fields, file by file", () => {
  const site = { ...read("./fixtures/collections.json"), meta: { ...read("./fixtures/collections.json").meta, lang: "en" } };
  const out = failing(
    site,
    (dir) => {
      const folder = join(dir, "content/collections/projects");
      writeFileSync(join(folder, "Bad_Name.json"), '{\n  "title": 5,\n  "kind": "Villa",\n  "cover": { "src": "/x.jpg" },\n  "extra": 1\n}\n');
      writeFileSync(join(folder, "broken.json"), '{ "title": "x", }');
      mkdirSync(join(dir, "content/collections/blog"));
      writeFileSync(join(dir, "content/collections/blog/a.json"), "{}");
      withSite(dir, (s) => {
        s.pages[0].nodes.find((n) => n.type === "CollectionList").props.collection = "products";
      });
    },
    /Bad_Name\.json: the file name "Bad_Name" may only hold/,
    /Bad_Name\.json › title \(line 2\): expected text/,
    /Bad_Name\.json › kind \(line 3\): must be one of "Konut", "Ofis", "Ticari"/,
    /Bad_Name\.json › cover \(line 4\): the image needs a description/,
    /broken\.json: not valid JSON at line 1/,
    /shows the collection "products", which the site does not define/,
  );
  assert.match(out, /content\/collections\/blog is not a collection of the site/);
  assert.match(out, /"extra" is not a field of this collection/);
});

test("null where a list or a value is expected is an error, as the build would fail", () => {
  const out = failing(
    english(),
    (dir) =>
      withSite(dir, (s) => {
        s.pages[0].nodes.find((n) => n.type === "Stats").props.items = null;
        s.pages[0].nodes.find((n) => n.type === "FAQ").props = null;
      }),
    /items \(line \d+\): expected a list, found null/,
    /FAQ \([^)]+\) \(line \d+\): expected an object, found null/,
  );
  assert.equal(out.match(/FAQ \([^)]+\) \(line \d+\): expected an object/g).length, 1);
});

test("a drawn image without a description is an error; a named person's photo is not", () => {
  const out = failing(
    english(),
    (dir) =>
      withSite(dir, (s) => {
        s.pages[0].nodes.find((n) => n.type === "HeroSplit").props.image.alt = "";
        const people = s.pages[0].nodes.find((n) => n.type === "Testimonials").props.items;
        people.forEach((p) => p.photo && (p.photo.alt = ""));
      }),
    /HeroSplit.*image \(line \d+\): the image needs a description \(alt\)/,
  );
  assert.doesNotMatch(out, /Testimonials.*needs a description/);
});

test("a custom block's props are checked against the fields its source declares", () => {
  const site = read("./fixtures/custom-block.json");
  const dir = exportTo(site);
  try {
    const schema = JSON.parse(readFileSync(join(dir, "content/site.schema.json"), "utf8"));
    assert.deepEqual(Object.keys(schema.$defs["block-Duyuru"].properties).sort(), [
      "animation", "appearance", "body", "href", "image", "items", "padding", "title",
    ]);
    withSite(dir, (s) => {
      const node = s.pages[0].nodes.find((n) => n.type === "Duyuru");
      node.props.items = [{ text: 3 }];
      node.props.extra = 1;
    });
    const r = check(dir);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /Duyuru \([^)]+\) › items\[0\] › text \(\d+\. satır\): metin olmalı, tam sayı bulundu/);
    assert.match(r.out, /"extra" bu bloğun bir alanı değil/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a custom block whose fields are not a plain literal is a known type with unchecked props", () => {
  const site = read("./fixtures/custom-block.json");
  const block = site.custom.find((b) => b.name === "Duyuru");
  block.source = block.source.replace("export const fields = {", "const base = {};\nexport const fields = {\n  ...base,");
  const dir = exportTo(site);
  try {
    const schema = JSON.parse(readFileSync(join(dir, "content/site.schema.json"), "utf8"));
    assert.equal(schema.$defs["block-Duyuru"], undefined);
    assert.equal(check(dir).code, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("an entry date that does not exist is an error; past the editor's entry limit is a warning", () => {
  const base = read("./fixtures/collections.json");
  const site = { ...base, meta: { ...base.meta, lang: "en" } };
  failing(
    site,
    (dir) => {
      const folder = join(dir, "content/collections/projects");
      const [first] = readdirSync(folder);
      const entry = JSON.parse(readFileSync(join(folder, first), "utf8"));
      writeFileSync(join(folder, first), JSON.stringify({ ...entry, date: "2024-02-30" }, null, 2));
    },
    /date \(line \d+\): expected a date \(YYYY-MM-DD\)/,
  );
  const dir = exportTo(site);
  try {
    const folder = join(dir, "content/collections/team");
    for (let i = 0; i < 1001; i++) writeFileSync(join(folder, `p${i}.json`), '{ "name": "P" }\n');
    const r = check(dir);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /content\/collections\/team: 1003 entries; the site builds, but the editor loads only the first 1000/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a Collection block showing a collection the site no longer has is a warning, as the site still builds", () => {
  const base = read("./fixtures/collections.json");
  const dir = exportTo({ ...base, meta: { ...base.meta, lang: "en" } });
  try {
    withSite(dir, (s) => {
      s.pages[0].nodes.find((n) => n.type === "CollectionList").props.collection = "gone";
    });
    const r = check(dir);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /shows the collection "gone", which the site does not define/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("entries the build cannot read or route are named: a raw tab, a reserved name, pages turned on by hand", () => {
  const base = read("./fixtures/collections.json");
  const site = { ...base, meta: { ...base.meta, lang: "en" } };
  const out = failing(
    site,
    (dir) => {
      const folder = join(dir, "content/collections/projects");
      writeFileSync(join(folder, "tabbed.json"), '{ "title": "a\tb" }\n');
      writeFileSync(join(folder, "index.json"), '{ "title": "Index" }\n');
      withSite(dir, (s) => {
        s.collections.find((c) => c.name === "team").pages = true;
        s.collections.find((c) => c.name === "team").entries = [{ slug: "x", data: {} }];
      });
    },
    /tabbed\.json: not valid JSON .*control character/,
    /"index" cannot be an entry's name/,
    /"pages" is on, but this project has no entry page route for "team"/,
  );
  assert.match(out, /entries of "team" written in content\/site\.json are not built/);
});

test("a link to an entry's own page is a link to a page of the site", () => {
  const base = read("./fixtures/collections.json");
  const dir = exportTo({ ...base, meta: { ...base.meta, lang: "en" } });
  const slug = readdirSync(join(dir, "content/collections/projects"))[0].replace(/\.json$/, "");
  withSite(dir, (s) => {
    s.pages[0].nodes.push({ id: "lnk", type: "CTA", props: { title: "x", cta: { label: "See", href: `/projects/${slug}` } } });
  });
  withSite(dir, (s) => {
    s.pages[0].nodes.push({ id: "lnk2", type: "CTA", props: { title: "x", cta: { label: "See", href: "/projects/no-such-entry" } } });
  });
  const { out } = check(dir);
  assert.doesNotMatch(out, new RegExp(`links to /projects/${slug}`));
  assert.match(out, /links to \/projects\/no-such-entry/);
});
