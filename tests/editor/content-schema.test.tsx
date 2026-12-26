import { readFileSync, writeFileSync } from "node:fs";
import { expect, test } from "vitest";
import { BLOCK_FILES } from "@/generated/files.mjs";
import { buildContentSchema } from "@/puck/content-schema";

/**
 * lib/content-schema.json is generated from the zod schema and the blocks'
 * field definitions. When a field changes on purpose, refresh it with
 *
 *   KILN_SNAPSHOT=1 npm run test:editor
 *
 * and review the diff: it is what `npm run check` will accept in every
 * downloaded project from then on.
 */
const PATH = "lib/content-schema.json";

test("lib/content-schema.json matches the schema and the field definitions", () => {
  const now = JSON.stringify(buildContentSchema(), null, 2) + "\n";
  if (process.env.KILN_SNAPSHOT === "1") writeFileSync(PATH, now);
  expect(readFileSync(PATH, "utf8")).toBe(now);
});

test("every built-in block has a props schema", () => {
  const { blocks } = buildContentSchema();
  for (const type of Object.keys(BLOCK_FILES)) expect(blocks[type], type).toBeDefined();
});
