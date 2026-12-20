import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { specifiers } from "../scripts/shipped-files.mjs";
import { flattenNodes } from "../lib/slots.mjs";

/**
 * M21: does CI's export step build every block at least once?
 *
 * CI downloads and builds only the sites named in the workflow. If a block
 * is in none of them, a regression in that block passes CI. The list is
 * read from the blocks/index.ts registry, the built sites from the
 * verify:export lines in ci.yml.
 */
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const blocks = [...read("../blocks/index.ts").matchAll(/^import \{ (\w+) \} from "\.\//gm)].map((m) => m[1]);
const DEFAULT = "data/demos/kepenk.json"; // scripts/verify-export.mjs

function builds() {
  const lines = [...read("../.github/workflows/ci.yml").matchAll(/^\s*- run: npm run verify:export(.*)$/gm)];
  return lines.map((m) => {
    const arg = m[1].replace(/^\s*--\s*/, " ").trim().split(/\s+/).filter(Boolean);
    return { file: arg.find((a) => !a.startsWith("--")) ?? DEFAULT, astro: arg.includes("--astro") };
  });
}

function types(file) {
  const site = JSON.parse(read(`../${file}`));
  const pages = site.pages ?? [{ nodes: site.nodes ?? [] }];
  // Blocks inside columns are built too.
  return new Set(pages.flatMap((p) => flattenNodes(p.nodes ?? []).map((n) => n.type)));
}

test("M21: every block goes into at least one Next and one Astro build in CI", () => {
  assert.ok(blocks.length > 20, "could not read blocks/index.ts");
  const list = builds();
  assert.ok(list.length > 0, "no verify:export in ci.yml");
  for (const astro of [false, true]) {
    const covered = new Set(list.filter((d) => d.astro === astro).flatMap((d) => [...types(d.file)]));
    const missing = blocks.filter((b) => !covered.has(b));
    assert.deepEqual(missing, [], `blocks that never go into an ${astro ? "Astro" : "Next"} build`);
  }
});

test("M31: the shipped file scan counts single-quoted imports and not ones in comments", () => {
  const sourceText = `import { a } from './a';\nimport "./yan";\n// import { b } from "./yorum";\n/* import c from "./blok" */\nexport { d } from "./d";`;
  assert.deepEqual(specifiers(sourceText), ["./a", "./yan", "./d"]);
});
