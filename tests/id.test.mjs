import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

/**
 * M24: crypto.randomUUID exists only in a secure context (https /
 * localhost). It was missing in the editor opened from a phone with
 * http://192.168…, and the first open crashed. Ids now come from the
 * generator with a fallback in lib/id.ts.
 */

const UUID4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const { newId } = await import("../.test-build/lib/id.js");

/** Runs fn with globalThis.crypto temporarily replaced. */
function withCrypto(fake, fn) {
  const old = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  Object.defineProperty(globalThis, "crypto", { value: fake, configurable: true, writable: true });
  try {
    return fn();
  } finally {
    Object.defineProperty(globalThis, "crypto", old);
  }
}

test("güvenli bağlamda crypto.randomUUID kullanılıyor", () => {
  assert.match(newId(), UUID4);
});

test("randomUUID yokken (http) getRandomValues ile geçerli ve tekil kimlik", () => {
  const real = globalThis.crypto;
  const ids = withCrypto({ getRandomValues: (b) => real.getRandomValues(b) }, () =>
    Array.from({ length: 1000 }, () => newId()),
  );
  for (const k of ids) assert.match(k, UUID4);
  assert.equal(new Set(ids).size, ids.length);
});

test("crypto hiç yokken de kimlik üretiliyor", () => {
  const k = withCrypto(undefined, () => newId());
  assert.match(k, UUID4);
});

test("studio kodunda korumasız crypto.randomUUID çağrısı kalmadı", () => {
  const found = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(tsx?|mjs)$/.test(name) && path !== join("lib", "id.ts")) {
        if (readFileSync(path, "utf8").includes("crypto.randomUUID")) found.push(path);
      }
    }
  };
  for (const dir of ["app", "lib", "puck", "blocks"]) walk(dir);
  assert.deepEqual(found, [], "yeniKimlik() kullanın (lib/id.ts)");
});
