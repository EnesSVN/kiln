import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

/**
 * M24: crypto.randomUUID yalnızca güvenli bağlamda (https / localhost) var.
 * Telefondan http://192.168… ile açılan editörde yoktu ve ilk açılış
 * çöküyordu. Kimlikler artık lib/kimlik.ts'teki yedekli üreticiden geliyor.
 */

const UUID4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const { yeniKimlik } = await import("../.test-build/lib/kimlik.js");

/** globalThis.crypto'yu geçici olarak değiştirip fn'i çalıştırır. */
function cryptoIle(sahte, fn) {
  const eski = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  Object.defineProperty(globalThis, "crypto", { value: sahte, configurable: true, writable: true });
  try {
    return fn();
  } finally {
    Object.defineProperty(globalThis, "crypto", eski);
  }
}

test("güvenli bağlamda crypto.randomUUID kullanılıyor", () => {
  assert.match(yeniKimlik(), UUID4);
});

test("randomUUID yokken (http) getRandomValues ile geçerli ve tekil kimlik", () => {
  const gercek = globalThis.crypto;
  const kimlikler = cryptoIle({ getRandomValues: (b) => gercek.getRandomValues(b) }, () =>
    Array.from({ length: 1000 }, () => yeniKimlik()),
  );
  for (const k of kimlikler) assert.match(k, UUID4);
  assert.equal(new Set(kimlikler).size, kimlikler.length);
});

test("crypto hiç yokken de kimlik üretiliyor", () => {
  const k = cryptoIle(undefined, () => yeniKimlik());
  assert.match(k, UUID4);
});

test("studio kodunda korumasız crypto.randomUUID çağrısı kalmadı", () => {
  const bulunan = [];
  const gez = (dir) => {
    for (const ad of readdirSync(dir)) {
      const yol = join(dir, ad);
      if (statSync(yol).isDirectory()) gez(yol);
      else if (/\.(tsx?|mjs)$/.test(ad) && yol !== join("lib", "kimlik.ts")) {
        if (readFileSync(yol, "utf8").includes("crypto.randomUUID")) bulunan.push(yol);
      }
    }
  };
  for (const dir of ["app", "lib", "puck", "blocks"]) gez(dir);
  assert.deepEqual(bulunan, [], "yeniKimlik() kullanın (lib/kimlik.ts)");
});
