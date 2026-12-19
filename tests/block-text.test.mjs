import assert from "node:assert/strict";
import test from "node:test";
import { bt } from "../.test-build/lib/block-text.js";

/**
 * The fixed texts in blocks reach screen readers: a wrong language slips
 * through silently, and no build breaks. The contract is pinned down here.
 */

test("picks by the site language", () => {
  assert.equal(bt("en", "openMenu"), "Open menu");
  assert.equal(bt("tr", "openMenu"), "Menüyü aç");
});

test("a regional tag falls back to the primary subtag", () => {
  assert.equal(bt("tr-TR", "mainMenu"), "Ana menü");
  assert.equal(bt("EN-GB", "mainMenu"), "Main menu");
});

test("an unknown language and a missing value fall back to English", () => {
  assert.equal(bt("de", "closeMenu"), "Close menu");
  assert.equal(bt(undefined, "closeMenu"), "Close menu");
});

test("the placeholder goes inside the sentence, not appended at the end", () => {
  // The order changes from language to language; appending the number to the string would break Turkish.
  assert.equal(bt("en", "goToSlide", { n: 3 }), "Go to slide 3");
  assert.equal(bt("tr", "goToSlide", { n: 3 }), "3. slayta git");
  assert.equal(bt("en", "slideOfTotal", { n: 2, total: 5 }), "Slide 2 of 5");
  assert.equal(bt("tr", "slideOfTotal", { n: 2, total: 5 }), "5 slayttan 2.");
});

test("a placeholder without a value stays as it is", () => {
  assert.equal(bt("en", "goToSlide", { other: 1 }), "Go to slide {n}");
});
