#!/usr/bin/env node
/**
 * Birim testler — node:test, yeni bağımlılık yok.
 *
 * Node 22 TypeScript'i bayraksız çalıştıramıyor. Test edilecek modüller
 * projedeki tsc ile .test-build/ altına derlenip oradan import ediliyor;
 * testler .mjs olarak tests/ altında duruyor.
 *
 * Derlenen çıktı ESM ama uzantısız import kullanıyor ("./schema"), Node bunu
 * çözemez — bu yüzden import specifier'ları burada .js ile tamamlanıyor.
 * Bundler'lar bu işi normalde kendileri yapıyor; test koşarken bundler yok.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, ".test-build");

function run(cmd, args) {
  const r = spawnSync(cmd, args, { cwd: ROOT, stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

// Dışa aktarma testleri generated/files.mjs'i okuyor; tazele ki eski paketle
// geçip yenisiyle kırılmasın.
run(process.execPath, [join(ROOT, "scripts", "bundle.mjs")]);

rmSync(OUT, { recursive: true, force: true });
// .bin/tsc Windows'ta .cmd; Node kabuksuz çalıştırmıyor. Paketin kendi betiği her yerde aynı.
run(process.execPath, [join(ROOT, "node_modules", "typescript", "bin", "tsc"), "-p", "tsconfig.test.json"]);

/** Uzantısız göreli import'lara .js ekle. */
function fix(directory) {
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      fix(path);
      continue;
    }
    if (!name.endsWith(".js")) continue;
    const s = readFileSync(path, "utf8").replace(
      /(from\s+")(\.[^"]*?)(")/g,
      (full, a, modPath, b) => (/\.(js|mjs|json)$/.test(modPath) ? full : `${a}${modPath}.js${b}`),
    );
    writeFileSync(path, s);
  }
}
fix(OUT);

// Dizin yerine dosyaları tek tek ver: Node 22+ "--test tests/" argümanını
// dizin olarak değil dosya/glob olarak yorumluyor ve hiç test bulamıyor.
const tests = readdirSync(join(ROOT, "tests"))
  .filter((name) => name.endsWith(".test.mjs"))
  .sort()
  .map((name) => join("tests", name));
run(process.execPath, ["--test", ...tests]);
