import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildProjectFiles } from "../lib/export-core.mjs";
import * as bundle from "../generated/files.mjs";
import { filesLeftBehind } from "../.test-build/lib/import-left-behind.js";

const site = JSON.parse(readFileSync(new URL("./fixtures/custom-block.json", import.meta.url), "utf8"));
const written = buildProjectFiles(site, bundle);
const restored = new Set(["content/site.json", ...site.custom.map((b) => `blocks/Custom/${b.name}.tsx`)]);
const downloaded = () => ({ ...written.files, ...written.assets });
const compare = async (files) => {
  const { added, changed } = await filesLeftBehind({ paths: Object.keys(files), restored, written, read: async (path) => files[path] });
  return [...added, ...changed].sort();
};

test("an untouched download leaves nothing behind", async () => {
  assert.deepEqual(await compare(downloaded()), []);
});

test("tool output, lock files and line endings are not reported", async () => {
  const files = downloaded();
  for (const path of ["node_modules/a/index.js", ".next/x.json", "package-lock.json", "next-env.d.ts", ".DS_Store"]) {
    files[path] = "x";
  }
  files["README.md"] = files["README.md"].replace(/\n/g, "\r\n");
  files["app/globals.css"] = files["app/globals.css"].replace(/^@source inline\(.*\);$/m, '@source inline("p-1");');
  assert.deepEqual(await compare(files), []);
});

test("files added or edited by hand are listed", async () => {
  const files = downloaded();
  files["app/api/hello/route.ts"] = "export const GET = () => new Response();";
  files["package.json"] = files["package.json"].replace('"next"', '"left-pad": "1", "next"');
  files["blocks/Custom/helper.ts"] = "export default 1;";
  assert.deepEqual(await compare(files), ["app/api/hello/route.ts", "blocks/Custom/helper.ts", "package.json"]);
  const { added, changed } = await filesLeftBehind({ paths: Object.keys(files), restored, written, read: async (path) => files[path] });
  assert.deepEqual(added, ["app/api/hello/route.ts", "blocks/Custom/helper.ts"]);
  assert.deepEqual(changed, ["package.json"]);
});

test("only files the editor writes are read; the user's own files are listed by name", async () => {
  const files = downloaded();
  files["public/photos/big.jpg"] = "x";
  files["constructor"] = "a file named like an object key";
  files["app/api/hello/route.ts"] = "export const GET = () => new Response();";
  const asked = [];
  const { added: left } = await filesLeftBehind({
    paths: Object.keys(files),
    restored,
    written,
    read: async (path) => (asked.push(path), files[path]),
  });
  assert.deepEqual(left, ["app/api/hello/route.ts", "constructor", "public/photos/big.jpg"]);
  assert.ok(asked.every((path) => Object.hasOwn(written.files, path)), asked.join(", "));
});
