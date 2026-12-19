import assert from "node:assert/strict";
import test from "node:test";
import { resp } from "../.test-build/lib/responsive.js";

/**
 * resp() is the heart of the system: the number in the JSON turns into a
 * Tailwind class here. Wrong rounding silently produces the wrong spacing
 * — the build does not break, the page does. That is why the rounding
 * behaviour is pinned down by a test.
 */

test("a single number produces a single class", () => {
  assert.equal(resp(16, "p"), "p-4");
  assert.equal(resp(0, "p"), "p-0");
});

test("breakpoints come out with the md/lg prefix", () => {
  assert.equal(resp({ base: 16, md: 32, lg: 96 }, "p"), "p-4 md:p-8 lg:p-24");
});

test("a missing breakpoint produces no class", () => {
  assert.equal(resp({ base: 24 }, "gap"), "gap-6");
  assert.equal(resp({ base: 24, lg: 48 }, "gap"), "gap-6 lg:gap-12");
});

test("a value off the scale is rounded to the nearest step", () => {
  // SCALE: 0 4 8 12 16 24 32 48 64 96
  assert.equal(resp(17, "p"), "p-4", "17 -> 16");
  // 20 is equally far from both steps; reduce keeps the first it finds (16).
  assert.equal(resp(20, "p"), "p-4", "20 -> 16");
  assert.equal(resp(1000, "p"), "p-24", "above the limit goes to the largest step");
  assert.equal(resp(-5, "p"), "p-0", "negative goes to the smallest step");
});

test("undefined produces no class", () => {
  assert.equal(resp(undefined, "p"), "");
});

test("the prefix is applied to every step", () => {
  assert.equal(resp({ base: 8, md: 8 }, "gap-x"), "gap-x-2 md:gap-x-2");
});
