import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildProjectFiles, setAsideBlocks } from "../lib/export-core.mjs";
import * as bundle from "../generated/files.mjs";
import {
  customBlocksFromFiles,
  checkCustomFields,
  checkCustomBlock,
  customBlockUsage,
  deleteCustomBlock,
  writeCustomBlock,
  customRespUsage,
} from "../lib/custom-block-core.mjs";
import { foreignTypes, validateSite } from "../.test-build/lib/import-core.js";
import { SiteSchema } from "../.test-build/lib/schema.js";

/**
 * Custom blocks: rules, writing to/deleting from the site, schema, loading
 * back and the downloaded project. Compiling in the browser and the canvas
 * are in tests/editor/custom-block.
 */

const BUILT_IN = Object.keys(bundle.BLOCK_FILES);
const fixture = JSON.parse(readFileSync(new URL("./fixtures/custom-block.json", import.meta.url), "utf8"));
const announcement = fixture.custom.find((b) => b.name === "Duyuru").source;

const block = (name, body = "", param = "{ title }: { title: string }") => `import { Reveal } from "@/lib/Reveal";
export default function ${name}(${param}) {
  ${body}
  return <section className="bg-[var(--c-bg)]"><Reveal>{title}</Reveal></section>;
}
`;

const codes = (result) => result.map((s) => s.code);

test("the blocks in the fixture follow the rules", () => {
  for (const { name, source } of fixture.custom) {
    const r = checkCustomBlock(source, BUILT_IN);
    assert.equal(r.name, name);
    assert.deepEqual(r.errors, [], name);
    assert.deepEqual(r.warnings, [], name);
  }
});

test("name: export default function required, its format and clashes with built-ins", () => {
  assert.deepEqual(codes(checkCustomBlock("export default () => null", BUILT_IN).errors), ["nameMissing"]);
  assert.deepEqual(codes(checkCustomBlock(block("kucuk"), BUILT_IN).errors), ["nameFormat"]);
  assert.deepEqual(codes(checkCustomBlock(block("About"), BUILT_IN).errors), ["nameBuiltIn"]);
  // Example code in a comment does not count as the name.
  assert.equal(checkCustomBlock(`// export default function Sahte() {}\n${block("Gercek")}`, BUILT_IN).name, "Gercek");
});

test("the import list, use client and untyped parameters are errors", () => {
  const r = checkCustomBlock(`"use client";\nimport fs from "node:fs";\nimport x from "../../lib/storage";\n${block("Yasak")}`, BUILT_IN);
  assert.deepEqual(codes(r.errors).sort(), ["importForbidden", "importForbidden", "useClient"]);
  assert.equal(r.errors.find((h) => h.code === "importForbidden").line, 2);
  // Tipsiz prop: indirilen proje strict TS, derlenmez.
  assert.deepEqual(codes(checkCustomBlock(block("Tipsiz", "", "{ title }"), BUILT_IN).errors), ["typeMissing"]);
  // Parametresiz blok serbest.
  assert.deepEqual(
    checkCustomBlock(`export default function Bos() { return <section><Reveal>x</Reveal></section>; }`, BUILT_IN).errors,
    [],
  );
});

test("warnings: hard-coded colour, image without alt and lazy, no Reveal", () => {
  const r = checkCustomBlock(
    `export default function Uyari() {
  return <section style={{ color: "#ff0000" }}><img src="/a.png" /></section>;
}`,
    BUILT_IN,
  );
  assert.deepEqual(r.errors, []);
  assert.deepEqual(codes(r.warnings).sort(), ["hardcodedColor", "imgAlt", "imgLazy", "revealMissing"]);
});

test("resp usage is parsed; a call that cannot be parsed is an error", () => {
  assert.deepEqual(customRespUsage(announcement).usage, [["padding", "p"]]);
  const r = checkCustomBlock(block("Resp", `const c = resp(props.gap, onek);`), BUILT_IN);
  assert.deepEqual(codes(r.errors), ["respFormat"]);
});

test("field definition check", () => {
  assert.deepEqual(checkCustomFields(undefined), []);
  assert.deepEqual(codes(checkCustomFields([])), ["fieldsNotObject"]);
  assert.deepEqual(
    codes(
      checkCustomFields({
        id: { type: "text" },
        color: { type: "color" },
        size: { type: "select" },
        list: { type: "array" },
        inner: { type: "object", objectFields: { lang: { type: "text" } } },
      }),
    ),
    ["fieldNameReserved", "fieldType", "fieldOptions", "fieldSubfields", "fieldNameReserved"],
  );
});

test("writing: a new block at the end, a rename moves the nodes", () => {
  const first = writeCustomBlock({ ...fixture, custom: undefined }, announcement);
  assert.deepEqual(first.custom.map((b) => b.name), ["Duyuru"]);

  const newSource = announcement.replace("export default function Duyuru", "export default function Haber");
  const after = writeCustomBlock(fixture, newSource, "Duyuru");
  assert.deepEqual(after.custom.map((b) => b.name), ["Haber", "SayacKutusu"], "yeri korunuyor");
  assert.equal(customBlockUsage(after, "Duyuru"), 0);
  assert.equal(customBlockUsage(after, "Haber"), customBlockUsage(fixture, "Duyuru"));
  assert.equal(customBlockUsage(fixture, "Duyuru"), 2, "the fixture did not change");
});

test("deleting: the record and all its uses go", () => {
  const after = deleteCustomBlock(fixture, "Duyuru");
  assert.deepEqual(after.custom.map((b) => b.name), ["SayacKutusu"]);
  assert.equal(customBlockUsage(after, "Duyuru"), 0);
  assert.equal(deleteCustomBlock(after, "SayacKutusu").custom, undefined);
});

test("schema: name pattern, built-in name, duplicates and source/name agreement", () => {
  assert.equal(SiteSchema.safeParse(fixture).success, true);
  const corrupt = (custom) => SiteSchema.safeParse({ ...fixture, custom }).success;
  assert.equal(corrupt([{ name: "About", source: block("About") }]), false);
  assert.equal(corrupt([fixture.custom[0], fixture.custom[0]]), false);
  assert.equal(corrupt([{ name: "Baska", source: announcement }]), false);
  assert.equal(corrupt([{ name: "kucuk", source: block("kucuk") }]), false);
});

test("loading back: a custom block type counts as a known type", () => {
  assert.doesNotThrow(() => validateSite(fixture, BUILT_IN));
  assert.deepEqual(foreignTypes(validateSite(fixture, BUILT_IN), BUILT_IN), []);
  const without = validateSite({ ...fixture, custom: undefined }, BUILT_IN);
  assert.deepEqual(foreignTypes(without, BUILT_IN), ["Duyuru"]);
});

test("loading back: custom[] is rebuilt from the blocks/Custom files", () => {
  const { files } = buildProjectFiles(fixture, bundle);
  const entries = Object.entries(files).map(([path, text]) => ({ path: `proje/${path}`, text }));
  assert.deepEqual(customBlocksFromFiles(entries), fixture.custom.slice().sort((a, b) => a.name.localeCompare(b.name)));
  // A file outside the folder, or without a name, is not taken.
  assert.deepEqual(
    customBlocksFromFiles([
      { path: "blocks/About/About.tsx", text: block("About") },
      { path: "blocks/Custom/Adsiz.tsx", text: "export default () => null" },
    ]),
    [],
  );
});

test("downloaded project: files, registry, site.json and spacing classes", () => {
  const { files } = buildProjectFiles(fixture, bundle);
  assert.equal(files["blocks/Custom/Duyuru.tsx"], announcement, "the source as it is");
  assert.ok(files["blocks/Custom/SayacKutusu.tsx"], "unused ones are written too");
  assert.match(files["blocks/index.ts"], /^import Duyuru from "\.\/Custom\/Duyuru";$/m);
  assert.match(files["blocks/index.ts"], /^ {2}SayacKutusu,$/m);
  assert.equal("custom" in JSON.parse(files["content/site.json"]), false);
  // padding {base:24, md:48} -> p-6 md:p-12 (resp usage is read from the source).
  assert.match(files["app/globals.css"], /@source inline\("[^"]*\bmd:p-12\b[^"]*"\)/);
  assert.match(files["README.md"], /\*\*Duyuru\*\* — kendi bloğun `blocks\/Custom\/Duyuru\.tsx`/);
});

test("downloaded project: a broken custom block is written as it is and not connected", () => {
  const source = `import helper from "./helper";\n${announcement}`;
  const broken = {
    ...fixture,
    custom: fixture.custom.map((b) => (b.name === "Duyuru" ? { ...b, source } : b)),
  };
  assert.deepEqual(setAsideBlocks(broken, BUILT_IN), { unknown: [], custom: ["Duyuru"] });
  for (const target of ["next", "astro"]) {
    const { files } = buildProjectFiles(broken, bundle, { target });
    assert.equal(files["blocks/Custom/Duyuru.tsx"], source);
    assert.doesNotMatch(files["blocks/index.ts"], /Duyuru/);
    assert.match(files["blocks/index.ts"], /SayacKutusu/);
    assert.match(files["tsconfig.json"], /"exclude": \[[^\]]*"blocks\/Custom\/Duyuru\.tsx"/);
    assert.match(files["content/site.json"], /"type": "Duyuru"/);
  }
});

test("downloaded project: an unknown type keeps its data and does not stop the download", () => {
  const unknown = { ...fixture, custom: undefined };
  const { files } = buildProjectFiles(unknown, bundle);
  assert.match(files["content/site.json"], /"type": "Duyuru"/);
  assert.doesNotMatch(files["blocks/index.ts"], /Duyuru/);
  assert.deepEqual(setAsideBlocks(unknown, BUILT_IN), { unknown: ["Duyuru"], custom: [] });
});

test("downloaded project: images in a block without code need no alt text", () => {
  const site = structuredClone(fixture);
  site.pages[0].nodes.push({ id: "x", type: "Pricing2", props: { image: { src: "/a.png", alt: "" } } });
  assert.doesNotThrow(() => buildProjectFiles(site, bundle));
});

test("downloaded project: a type name found on any object still stops it", () => {
  const site = structuredClone(fixture);
  site.pages[0].nodes.push({ id: "x", type: "constructor", props: {} });
  assert.throws(() => buildProjectFiles(site, bundle), /unknown block type: constructor/);
});

test("literalExport reads a plain literal without running the code, and gives up on anything else", async () => {
  const { literalExport } = await import("../lib/custom-block-core.mjs");
  const source = `
    // a comment with "quotes" and a // inside
    export const fields: Record<string, unknown> = {
      title: { type: "text", label: 'Title: "x"' }, /* note */
      link: { type: \`link\`, label: "https://example.com" },
      size: { type: "number", min: -1, max: 2.5 },
      kind: { type: "select", options: [{ label: "A", value: "a" }, { label: "None", value: null },], },
    } as const;
    export const defaultProps = { title: "Hi\\n", flag: true };
  `;
  assert.deepEqual(literalExport(source, "fields"), {
    title: { type: "text", label: 'Title: "x"' },
    link: { type: "link", label: "https://example.com" },
    size: { type: "number", min: -1, max: 2.5 },
    kind: { type: "select", options: [{ label: "A", value: "a" }, { label: "None", value: null }] },
  });
  assert.deepEqual(literalExport(source, "defaultProps"), { title: "Hi\n", flag: true });
  for (const bad of ['{ "__proto__": { type: "text" } }', "{ a: x }", "{ ...base }", "{ a: `${x}` }", "{ a: f() }", "[1, 2]", "{ a: 1"]) {
    assert.equal(literalExport(`export const fields = ${bad};`, "fields"), null, bad);
  }
  assert.equal(literalExport("export const label = 'x';", "fields"), null);
  // A commented-out or quoted definition above the real one is not taken.
  const shadowed = `// export const fields = { title: { type: "number" } };
/* export const fields = { x: 1 } */
const note = "export const fields = { y: 2 }";
export const fields = { title: { type: "text", label: "a // b" } };`;
  assert.deepEqual(literalExport(shadowed, "fields"), { title: { type: "text", label: "a // b" } });
  // An apostrophe in JSX text before the definition does not hide it.
  const jsx = `const Note = () => <p>Don't miss it</p>;\nexport const fields = { title: { type: "text" } };`;
  assert.deepEqual(literalExport(jsx, "fields"), { title: { type: "text" } });
  // With no real definition, one in a comment is not taken either, even
  // after such an apostrophe.
  for (const commented of [
    `const Note = () => <p>Don't miss it</p>;\n// export const fields = { title: { type: "number" } };`,
    `const Note = () => <p>Don't miss it</p>;\n/* export const fields = { title: { type: "number" } }; */`,
    `// export const fields = { title: { type: "number" } };\nexport default function Note() { return null; }`,
  ]) {
    assert.equal(literalExport(commented, "fields"), null, commented);
  }
  const url = `const Note = () => <p>Don't miss it</p>;\nconst home = "https://example.com";\nexport const fields = { title: { type: "text" } };`;
  assert.deepEqual(literalExport(url, "fields"), { title: { type: "text" } });
});
