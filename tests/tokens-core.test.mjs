import assert from "node:assert/strict";
import test from "node:test";
import { DENSITY, densityOf, fluid, validColor, isDark, mixHex, tokenVars } from "../lib/tokens-core.mjs";

/**
 * tokens-core is the calculation engine SHARED by the studio and the
 * export. A drift here means the preview and the downloaded site look
 * different — a silent class of bug that is hard to catch.
 */

test("mixHex iki ucu doğru veriyor", () => {
  assert.equal(mixHex("#000000", "#ffffff", 0), "#ffffff");
  assert.equal(mixHex("#000000", "#ffffff", 1), "#000000");
});

test("mixHex %3 karışım — yüzey rengi", () => {
  // On a light theme the surface darkens slightly, on a dark theme it lightens slightly: one formula.
  assert.equal(mixHex("#14181d", "#ffffff", 0.03), "#f8f8f8");
  assert.equal(mixHex("#ffffff", "#14181d", 0.03), "#1b1f24");
});

test("mixHex kısa hex ve # olmadan da çalışır", () => {
  assert.equal(mixHex("#000", "#fff", 0), "#ffffff");
  // Without # (M31: the test name said so, but did not try it).
  assert.equal(mixHex("000", "fff", 0), "#ffffff");
  assert.equal(mixHex("14181d", "ffffff", 0.03), "#f8f8f8");
});

test("fluid clamp üretir ve üst sınır token'ın kendisi", () => {
  assert.equal(fluid(65), "clamp(40px, 6.35vw, 65px)");
  assert.equal(fluid(17, 0.94), "clamp(16px, 1.66vw, 17px)");
});

test("yoğunluk oranları sırayla artıyor", () => {
  // The spacing between sections (2 x section) must be clearly apart from the
  // spacing inside a block (spaceLg) — and Compact < Normal < Spacious.
  const aspectRatio = (d) => [d.section.base, d.section.md, d.section.lg].map((s) => (2 * s) / d.spaceLg);
  const k = aspectRatio(DENSITY.compact);
  const n = aspectRatio(DENSITY.normal);
  const g = aspectRatio(DENSITY.wide);
  for (let i = 0; i < 3; i++) {
    assert.ok(k[i] < n[i], `kırılım ${i}: kompakt(${k[i]}) < normal(${n[i]})`);
    assert.ok(n[i] < g[i], `kırılım ${i}: normal(${n[i]}) < geniş(${g[i]})`);
  }
});

test("masaüstünde üç yoğunluk farklı padding veriyor", () => {
  const lg = new Set([DENSITY.compact, DENSITY.normal, DENSITY.wide].map((d) => d.section.lg));
  assert.equal(lg.size, 3, "lg'de üç yoğunluk da ayrı değer üretmeli");
});

test("densityOf bilinmeyen değerde normal'e düşer", () => {
  assert.equal(densityOf("wide"), DENSITY.wide);
  assert.equal(densityOf("bilinmeyen"), DENSITY.normal);
  assert.equal(densityOf(undefined), DENSITY.normal);
});

test("tokenVars yazı boyutlarının üst sınırını ölçekten alıyor, yüzey rengini türetiyor", () => {
  const t = {
    colors: { bg: "#ffffff", fg: "#14181d", muted: "#5c6672", primary: "#000", primaryFg: "#fff", border: "#eee" },
    font: { heading: "inter", body: "inter" },
    scale: { h1: 65, h2: 33, h3: 21, body: 17 },
    radius: 8,
    spacing: "normal",
  };
  const v = tokenVars(t);
  const max = (s) => Number(/,\s*([\d.]+)px\)$/.exec(s)[1]);
  assert.equal(max(v["--fs-h1"]), 65);
  assert.equal(max(v["--fs-h2"]), 33);
  assert.equal(max(v["--fs-h3"]), 21);
  assert.equal(max(v["--fs-body"]), 17);
  assert.equal(v["--c-surface"], "#f8f8f8");
});

test("koyuMu geçersiz renkte çökmez, açık zemin sayar (M2)", () => {
  assert.equal(isDark("#0e1116"), true);
  assert.equal(isDark("#ffffff"), false);
  for (const corrupt of ["#fffff", "white", "rgb(0,0,0)", "#ffffff80", "", "#", undefined, null]) {
    assert.equal(isDark(corrupt), false, String(corrupt));
  }
});

test("tokenVars bozuk bg ile de CSS üretir (M2)", () => {
  const tokens = {
    colors: { bg: "#fffff", fg: "#000000", muted: "#666666", primary: "#000000", primaryFg: "#ffffff", border: "#eeeeee" },
    font: { heading: "inter", body: "inter" },
    scale: { h1: 65, h2: 33, h3: 21, body: 17 },
    radius: 8,
    spacing: "normal",
  };
  assert.doesNotThrow(() => tokenVars(tokens));
});

test("gecerliRenk yalnız #rgb ve #rrggbb kabul eder", () => {
  for (const good of ["#fff", "#FFFFFF", "#0e1116"]) assert.equal(validColor(good), true, good);
  for (const bad of ["fff", "#ffff", "#fffff", "#ffffff80", "white", 'red";x', "#fff\n", null]) {
    assert.equal(validColor(bad), false, String(bad));
  }
});
