import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parseSite } from "./schema";
import type { Site } from "./types";

/**
 * data/demos/*.json — hand-written sample sites.
 *
 * Runs only ON THE SERVER (node:fs). /preview/[id] turns them into static
 * pages at build time; no need to swap comment lines.
 */
const DEMOS_DIR = join(process.cwd(), "data", "demos");

export function demoIds(): string[] {
  return readdirSync(DEMOS_DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.replace(/\.json$/, ""))
    .sort();
}

/** An unknown id returns null — so do attempts at paths outside the folder. */
export function loadDemo(id: string): Site | null {
  if (!demoIds().includes(id)) return null;
  return parseSite(JSON.parse(readFileSync(join(DEMOS_DIR, `${id}.json`), "utf8")));
}
