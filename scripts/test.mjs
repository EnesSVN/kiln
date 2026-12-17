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

function calistir(cmd, args) {
  const r = spawnSync(cmd, args, { cwd: ROOT, stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

// Dışa aktarma testleri generated/files.mjs'i okuyor; tazele ki eski paketle
// geçip yenisiyle kırılmasın.
calistir(process.execPath, [join(ROOT, "scripts", "bundle.mjs")]);

rmSync(OUT, { recursive: true, force: true });
// .bin/tsc Windows'ta .cmd; Node kabuksuz çalıştırmıyor. Paketin kendi betiği her yerde aynı.
calistir(process.execPath, [join(ROOT, "node_modules", "typescript", "bin", "tsc"), "-p", "tsconfig.test.json"]);

/** Uzantısız göreli import'lara .js ekle. */
function duzelt(dizin) {
  for (const ad of readdirSync(dizin)) {
    const yol = join(dizin, ad);
    if (statSync(yol).isDirectory()) {
      duzelt(yol);
      continue;
    }
    if (!ad.endsWith(".js")) continue;
    const s = readFileSync(yol, "utf8").replace(
      /(from\s+")(\.[^"]*?)(")/g,
      (tam, a, yolu, b) => (/\.(js|mjs|json)$/.test(yolu) ? tam : `${a}${yolu}.js${b}`),
    );
    writeFileSync(yol, s);
  }
}
duzelt(OUT);

// Dizin yerine dosyaları tek tek ver: Node 22+ "--test tests/" argümanını
// dizin olarak değil dosya/glob olarak yorumluyor ve hiç test bulamıyor.
const testler = readdirSync(join(ROOT, "tests"))
  .filter((ad) => ad.endsWith(".test.mjs"))
  .sort()
  .map((ad) => join("tests", ad));
calistir(process.execPath, ["--test", ...testler]);
