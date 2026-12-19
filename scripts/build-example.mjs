#!/usr/bin/env node
/**
 * Örnek çıktı repo'su — istendiğinde üretilir (`npm run build:example`),
 * depoda TUTULMAZ.
 *
 * "İndirdiğiniz dosyalar studio'nun çalıştırdığı dosyaların aynısı" iddiası
 * en iyi gerçek bir çıktıyla gösterilir. Ama o çıktıyı depoya işlemek elle
 * senkron tutulacak ikinci bir kopya yaratır: blok değişir, örnek eskir ve
 * iddia sessizce yalan olur.
 *
 * Bu yüzden örnek her çalıştırmada sıfırdan üretiliyor. Bir CI işi bunu
 * artifact olarak yayımlayabilir ya da ayrı bir repoya itebilir (bugün
 * böyle bir iş yok); kaynak depoda yalnızca bu betik durur. Çıktı dist/
 * altında: tsconfig orayı dışarıda bıraktığı için typecheck bozulmuyor.
 *
 * Kullanım:
 *   node scripts/build-example.mjs                    # data/demos/kepenk.json
 *   node scripts/build-example.mjs data/demos/bahce.json --out dist/ornek
 *   node scripts/build-example.mjs --all              # tüm demolar
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { MARKUP_CHARS, deleteBlocker } from "./example-output.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? undefined : args[i + 1];
};

const OUT_DIR = resolve(ROOT, flag("out") ?? "dist/example");
const all = args.includes("--all");
const given = args.find((a) => !a.startsWith("--") && a.endsWith(".json"));

const sites = all
  ? readdirSync(join(ROOT, "data", "demos"))
      .filter((f) => f.endsWith(".json"))
      .map((f) => join("data", "demos", f))
  : [given ?? join("data", "demos", "kepenk.json")];

// Silmeden önce, hiçbir şey üretilmeden: yanlış bir --out depoyu ya da
// başka bir klasörü silmesin.
const blocker = deleteBlocker(OUT_DIR, ROOT);
if (blocker) {
  console.error(`[example] ${OUT_DIR} silinmedi (${blocker}). Başka bir --out verin.`);
  process.exit(1);
}

// Örnek bugünkü bloklardan çıksın: generated/files.mjs eskiyse (blok
// değişti, bundle koşmadı) örnek de eski kodla üretiliyordu.
execFileSync(process.execPath, [join(ROOT, "scripts", "bundle.mjs")], { stdio: "inherit" });

const JSZip = (await import("jszip")).default;
const { buildProjectFiles } = await import(join(ROOT, "lib", "export-core.mjs"));
const bundle = await import(join(ROOT, "generated", "files.mjs"));

rmSync(OUT_DIR, { recursive: true, force: true });
mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(join(OUT_DIR, MARKUP_CHARS), "node scripts/build-example.mjs çıktısı; yeniden üretilince silinir.\n");

let totalFiles = 0;
for (const path of sites) {
  const absolute = isAbsolute(path) ? path : join(ROOT, path);
  const site = JSON.parse(readFileSync(absolute, "utf8"));
  const name = path.split("/").pop().replace(/\.json$/, "");
  const target = sites.length > 1 ? join(OUT_DIR, name) : OUT_DIR;

  const { files, assets } = buildProjectFiles(site, bundle);

  for (const [rel, content] of Object.entries(files)) {
    const file = join(target, rel);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
    totalFiles += 1;
  }
  for (const [rel, b64] of Object.entries(assets)) {
    const file = join(target, rel);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, Buffer.from(b64, "base64"));
    totalFiles += 1;
  }

  // Örneğin ne olduğunu açıklayan not — indirilen zip'te YOK, yalnızca burada.
  writeFileSync(
    join(target, "ORNEK.md"),
    [
      `# ${site.meta.title} — örnek çıktı`,
      "",
      "Bu klasör elle yazılmadı. `node scripts/build-example.mjs` her",
      `çalıştığında \`${path}\` dosyasından yeniden üretiliyor; Kiln'deki`,
      "\"Projeyi indir\" düğmesinin ürettiği zip'in birebir aynısı.",
      "",
      "Depoda tutulmuyor — eskimesin diye. Değiştirmeyin: bir sonraki",
      "üretimde kaybolur.",
      "",
    ].join("\n"),
  );
  console.log(`  · ${name} → ${target.replace(ROOT + "/", "")}`);
}

console.log(
  `[example] ${sites.length} örnek, ${totalFiles} dosya · ${OUT_DIR.replace(ROOT + "/", "")}`,
);
