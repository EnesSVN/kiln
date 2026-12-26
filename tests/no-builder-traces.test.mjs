import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { TARGETS, buildProjectFiles } from "../lib/export-core.mjs";
import * as bundle from "../generated/files.mjs";

/**
 * Principle 1: the downloaded project contains no line that belongs to the
 * studio. Every example site is exported in both output kinds and both
 * comment languages, and every file path and text line is searched for the
 * studio's name.
 *
 * The site's own content is not the studio's: the landing page is about
 * the studio and says its name. Before exporting, every string in the site
 * (titles, texts, ids, custom block source) has the name replaced, so a hit
 * can only come from code, templates or comments.
 */
const NAME = /kiln/i;

const dir = (path) => new URL(path, import.meta.url);
const read = (path) => JSON.parse(readFileSync(dir(path), "utf8"));

const SITES = [
  "../data/landing.json",
  "../data/landing-tr.json",
  ...readdirSync(dir("../data/demos")).map((name) => `../data/demos/${name}`),
  ...readdirSync(dir("./fixtures"))
    .filter((name) => name.endsWith(".json"))
    .map((name) => `./fixtures/${name}`),
];

/** The site with the studio's name taken out of every string value. */
function withoutName(value) {
  if (typeof value === "string") return value.replace(/kiln/gi, "Acme");
  if (Array.isArray(value)) return value.map(withoutName);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, withoutName(v)]));
  }
  return value;
}

/** The same site with the other comment language, when it has only one language. */
function languageVariants(site) {
  const variants = [site];
  if (!site.meta?.altLang) {
    const other = String(site.meta?.lang ?? "en").startsWith("tr") ? "en" : "tr";
    variants.push({ ...site, meta: { ...site.meta, lang: other } });
  }
  return variants;
}

function traces(site, target) {
  const { files, assets } = buildProjectFiles(site, bundle, { target });
  const found = [];
  for (const path of [...Object.keys(files), ...Object.keys(assets)]) {
    if (NAME.test(path)) found.push(`${path} (file name)`);
  }
  for (const [path, content] of Object.entries(files)) {
    if (typeof content !== "string") continue;
    content.split("\n").forEach((line, i) => {
      if (NAME.test(line)) found.push(`${path}:${i + 1}: ${line.trim()}`);
    });
  }
  return found;
}

for (const path of SITES) {
  for (const site of languageVariants(withoutName(read(path)))) {
    for (const target of TARGETS) {
      test(`no studio name in the ${target} export of ${path} (${site.meta?.lang ?? "default"})`, () => {
        assert.deepEqual(traces(site, target), []);
      });
    }
  }
}

test("the scan itself finds the name when it is there", () => {
  const site = read("../data/landing.json");
  assert.ok(traces(site, "next").length > 0, "the landing page's own content names the studio");
});
