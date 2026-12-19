import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * M17: the GitHub links on the landing page go to the project's own repo.
 * The repo address is read from the CI badge in the README: if the repo
 * moves, the test says these links need updating along with the badge.
 */
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const store = read("../README.md").match(/https:\/\/github\.com\/[^/\s)]+\/[^/\s)]+(?=\/actions)/)?.[0];

test("M17: the landing page's GitHub links go to the project's repo", () => {
  assert.ok(store, "no repo address found in the README");
  for (const file of ["../data/landing.json", "../data/landing-tr.json"]) {
    const paths = read(file).match(/https:\/\/github\.com\/[^"]*/g) ?? [];
    assert.ok(paths.length > 0, `${file}: no GitHub link`);
    for (const a of paths) assert.ok(a === store || a.startsWith(`${store}/`), `${file}: ${a} ≠ ${store}`);
  }
});

const json = (path) => JSON.parse(read(path));

test("M89 (D25): the Turkish landing data has the same structure as the English", () => {
  // data/landing-tr.json does not open in the app; it is the Turkish export
  // and test sample. It is synced by hand, and this test says when they
  // drift apart.
  const shape = (s) => ({
    theme: s.tokens,
    pages: s.pages.map((p) => [p.slug, p.nodes.map((n) => `${n.id}:${n.type}`)]),
  });
  const en = json("../data/landing.json");
  const tr = json("../data/landing-tr.json");
  assert.equal(en.meta.lang, "en");
  assert.equal(tr.meta.lang, "tr");
  assert.deepEqual(shape(tr), shape(en));
});

test("M89 (D13): the demo descriptions on the landing page give the right block count", () => {
  const NUMBER_WORDS = {
    en: { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 },
    tr: { pad2: 2, "üç": 3, "dört": 4, "beş": 5, "altı": 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, "on bir": 11, "on iki": 12 },
  };
  let checked = 0;
  for (const file of ["../data/landing.json", "../data/landing-tr.json"]) {
    const site = json(file);
    const words = NUMBER_WORDS[site.meta.lang];
    const pattern = new RegExp(`\\b(${Object.keys(words).sort((a, b) => b.length - a.length).join("|")}) (blocks|blok)\\b`, "i");
    const demos = site.pages.flatMap((p) => p.nodes).find((n) => n.id === "demolar");
    for (const card of demos.props.items) {
      const m = pattern.exec(card.text);
      if (!m) continue;
      const demo = json(`../data/demos/${card.href.split("/").pop()}.json`);
      const real = demo.pages.reduce((n, p) => n + p.nodes.length, 0);
      assert.equal(words[m[1].toLowerCase()], real, `${file}: ${card.title} "${m[0]}"`);
      checked++;
    }
  }
  assert.ok(checked > 0, "no description giving the block count was found");
});
