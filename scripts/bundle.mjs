#!/usr/bin/env node
/**
 * blocks/ + lib/ + template/ dosyalarını okuyup generated/ altına gömer.
 *
 * Çıktı repo'suna giden her satır buradan geçer. Dosyalar OLDUĞU GİBİ
 * kopyalanır — tek satır kod dönüşümü yoktur. "İndirdiğin kod studio'da
 * çalışan kodun aynısı" iddiası buna dayanıyor.
 *
 * Tek istisna comments: site Türkçe değilse comments scripts/comments.en.txt
 * tablosundaki İngilizceleriyle değişir. Burada yalnızca aralıklar
 * hesaplanır (COMMENTS_EN), değiştirme işini export yapar; kod aynı kalır.
 *
 * predev/prebuild olarak koşar.
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { shippedLib } from "./shipped-files.mjs";
import { translateFile, readTable } from "./comments.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT_DIR = join(ROOT, "generated");

/** Her çıktıda zaten bulunan paketler — blok bağımlılığı sayılmazlar. */
const BASE_DEPS = ["react", "react-dom", "next"];

const read = (rel) => readFileSync(join(ROOT, rel), "utf8");
const posix = (p) => p.split(sep).join("/");

function walk(dir, acc = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

/** Yorumları çıkar — regex taramaları yorumdaki metne takılmasın. */
function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

/**
 * Bloğun hangi prop'u hangi Tailwind öneki için kullandığını çıkarır:
 *   resp(padding, "p")  ->  ["padding", "p"]
 *
 * Export bu haritayla, sitenin GERÇEKTEN ürettiği sınıfları hesaplayıp
 * @source inline satırını daraltıyor.
 *
 * Ayrıştıramadığı bir resp( çağrısı görürse PATLAR. Sessizce atlarsa
 * ilgili blok çıktıda boşluksuz kalır ve bunu kimse fark etmez.
 */
function extractRespUsage(src, label) {
  const clean = stripComments(src);
  const usage = [];

  const strict = /resp\(\s*([A-Za-z_$][\w$]*)\s*,\s*"([a-z][a-z-]*)"\s*\)/g;
  const found = new Set();
  let m;
  while ((m = strict.exec(clean)) !== null) {
    found.add(m.index);
    usage.push([m[1], m[2]]);
  }

  // Eşleşmeyen resp( çağrısı kaldı mı?
  const any = /\bresp\s*\(/g;
  while ((m = any.exec(clean)) !== null) {
    if (!found.has(m.index)) {
      const snippet = clean.slice(m.index, m.index + 80).split("\n")[0];
      throw new Error(
        `[bundle] ${label}: ayrıştırılamayan resp() çağrısı.\n` +
          `  Beklenen biçim: resp(propAdi, "onek")\n` +
          `  Bulunan: ${snippet}\n` +
          `  Bu biçime uymayan çağrılar çıktıda boşluk sınıfı üretmez.`,
      );
    }
  }

  return usage;
}

/** blocks/index.ts kayıt defterinden blok adı -> dosya yolu. */
function readRegistry() {
  const src = read("blocks/index.ts");
  const map = {};
  // Bir satırda birden çok ad (`import { A, B } from "./x"`) ve tek tırnak
  // da kabul; tip importları (`type X`) blok değil.
  const re = /import\s*\{([^}]*)\}\s*from\s*(["'])\.\/([^"']+)\2/g;
  let m;
  while ((m = re.exec(stripComments(src))) !== null) {
    for (const name of m[1].split(",").map((x) => x.trim()).filter(Boolean)) {
      if (name.startsWith("type ")) continue;
      map[name.split(/\s+as\s+/).pop()] = `blocks/${m[3]}.tsx`;
    }
  }
  if (Object.keys(map).length === 0) {
    throw new Error("[bundle] blocks/index.ts içinde blok importu bulunamadı");
  }
  return map;
}

/** Kurulu gerçek sürümleri oku — çıktı, test ettiğimiz sürümlere sabitlensin. */
function installedVersion(pkg) {
  const p = JSON.parse(read(`node_modules/${pkg}/package.json`));
  return `^${p.version}`;
}

function main() {
  const files = {};

  // 1. Bloklar (index.ts hariç — export sadece kullanılanlarla yeniden üretir)
  const blockFiles = walk(join(ROOT, "blocks"))
    .map((f) => posix(relative(ROOT, f)))
    .filter((f) => f !== "blocks/index.ts");
  for (const f of blockFiles) files[f] = read(f);

  // 2. lib — liste import'lardan çıkıyor (scripts/shipped-files.mjs). Bir blok
  //    yeni bir paylaşılan dosya import ettiğinde kendiliğinden pakete girer;
  //    eskiden iki ayrı listeye elle yazmak gerekiyordu ve unutulunca açılan
  //    repo derlenmiyordu.
  const SHIPPED_LIB = shippedLib(ROOT);
  // Astro çıktısının listesi: render.tsx yok, şablonların kendi import'ları var.
  const SHIPPED_LIB_ASTRO = shippedLib(ROOT, "astro");
  for (const f of [...SHIPPED_LIB, ...SHIPPED_LIB_ASTRO]) files[f] = read(f);

  // 3. template
  for (const f of walk(join(ROOT, "template")).map((f) => posix(relative(ROOT, f)))) {
    files[f] = read(f);
  }

  // 4. Blok kayıt defteri + resp kullanımı
  const registry = readRegistry();
  const respUsage = {};
  for (const [name, path] of Object.entries(registry)) {
    if (!files[path]) {
      throw new Error(`[bundle] ${name} için dosya yok: ${path}`);
    }
    respUsage[name] = extractRespUsage(files[path], path);
  }

  // 5. Blokların npm bağımlılıkları — blok başına, otomatik.
  //
  // Elle liste tutmuyoruz: blok kaynağındaki "çıplak" import'lar (göreli
  // olmayan, @/ ile başlamayan) taranıp kurulu sürümleriyle eşleniyor.
  // Böylece bir blok yeni paket kullanmaya başlayınca burada kendiliğinden
  // görünüyor ve SADECE o blok kullanıldığında çıktıya giriyor.
  // Yorumdaki örnek import'lar sayılmıyor; tek tırnak da kabul.
  const bareRe = /from\s+(["'])([^"'.][^"']*)\1/g;
  const blockDeps = {};
  for (const [name, path] of Object.entries(registry)) {
    const found = {};
    let m;
    const code = stripComments(files[path]);
    while ((m = bareRe.exec(code)) !== null) {
      const spec = m[2];
      if (spec.startsWith("@/") || spec.startsWith("node:")) continue;
      // "embla-carousel-react/x" gibi alt yolları paket adına indir
      const pkg = spec.startsWith("@")
        ? spec.split("/").slice(0, 2).join("/")
        : spec.split("/")[0];
      if (BASE_DEPS.includes(pkg)) continue;
      found[pkg] = installedVersion(pkg);
    }
    if (Object.keys(found).length) blockDeps[name] = found;
  }


  // 6. Çıktı bağımlılıkları — zod/puck/jszip BURAYA GİRMEZ
  const deps = {
    dependencies: {
      next: installedVersion("next"),
      react: installedVersion("react"),
      "react-dom": installedVersion("react-dom"),
    },
    devDependencies: {
      "@tailwindcss/postcss": installedVersion("@tailwindcss/postcss"),
      "@types/node": installedVersion("@types/node"),
      "@types/react": installedVersion("@types/react"),
      "@types/react-dom": installedVersion("@types/react-dom"),
      tailwindcss: installedVersion("tailwindcss"),
      typescript: installedVersion("typescript"),
    },
  };

  // 7. public/ varlıkları — base64, çünkü png/jpg de olabilir.
  // Export bunlardan SADECE sitenin referans verdiklerini zip'e koyar.
  const assets = {};
  const publicDir = join(ROOT, "public");
  if (existsSync(publicDir)) {
    for (const full of walk(publicDir)) {
      const rel = posix(relative(ROOT, full));
      // public/thumbs studio'nun çekmece küçük resimleri — siteye ait değil.
      // Pakete girerse hem her export'a aday olur hem de base64 halleri
      // /edit'e boşuna ~200 KB yükler.
      if (rel.startsWith("public/thumbs/")) continue;
      assets[rel] = readFileSync(full).toString("base64");
    }
  }

  // 8. Yorumların İngilizcesi — yalnızca çıktıya giden dosyalar için.
  // Çevirisi eksik yorum build'i durdurmaz (Türkçe kalır); npm run
  // i18n:check onu dosya adıyla birlikte yakalar.
  const table = readTable();
  const commentsTr = {};
  let missingComments = 0;
  const toTranslate = [
    ...blockFiles,
    ...new Set([...SHIPPED_LIB, ...SHIPPED_LIB_ASTRO]),
    ...Object.keys(files).filter((f) => f.startsWith("template/")),
  ];
  for (const f of toTranslate) {
    const { changes, missing } = translateFile(files[f], f, table);
    if (changes.length) commentsTr[f] = changes;
    missingComments += missing.length;
  }
  if (missingComments) {
    console.warn(
      `[bundle] ${missingComments} comments have no Turkish translation; they stay English in Turkish downloads. ` +
        "Details: npm run i18n:check",
    );
  }

  mkdirSync(OUT_DIR, { recursive: true });

  const banner =
    "// scripts/bundle.mjs tarafından üretildi — ELLE DÜZENLEME.\n" +
    `// Kaynak: blocks/, ${SHIPPED_LIB.join(", ")}, template/\n`;

  const mjs =
    banner +
    `export const FILES = ${JSON.stringify(files, null, 2)};\n\n` +
    `export const BLOCK_FILES = ${JSON.stringify(registry, null, 2)};\n\n` +
    `export const RESP_USAGE = ${JSON.stringify(respUsage, null, 2)};\n\n` +
    `export const DEPS = ${JSON.stringify(deps, null, 2)};\n\n` +
    `export const BLOCK_DEPS = ${JSON.stringify(blockDeps, null, 2)};\n\n` +
    `export const SHIPPED_LIB = ${JSON.stringify(SHIPPED_LIB, null, 2)};\n\n` +
    `export const SHIPPED_LIB_ASTRO = ${JSON.stringify(SHIPPED_LIB_ASTRO, null, 2)};\n\n` +
    `export const PUBLIC_ASSETS = ${JSON.stringify(assets, null, 2)};\n\n` +
    `export const COMMENTS_TR = ${JSON.stringify(commentsTr)};\n`;
  writeFileSync(join(OUT_DIR, "files.mjs"), mjs);

  // Uygulamanın import ettiği tipli yüz. Veri tek yerde (files.mjs) duruyor;
  // Node tarafındaki verify betiği de aynı dosyayı okuyor.
  const ts =
    banner +
    `export { FILES, BLOCK_FILES, RESP_USAGE, DEPS, BLOCK_DEPS, SHIPPED_LIB, SHIPPED_LIB_ASTRO, PUBLIC_ASSETS, COMMENTS_TR } from "./files.mjs";\n`;
  writeFileSync(join(OUT_DIR, "files.ts"), ts);

  // Editör kendi bloklarının Tailwind sınıflarını tarayıcıda derliyor
  // (lib/custom-block.ts). Tema dosyası CSS olarak import edilemiyor (Next onu
  // sayfa stili sayar); metin olarak buraya yazılıyor.
  const theme = readFileSync(join(ROOT, "node_modules", "tailwindcss", "theme.css"), "utf8");
  writeFileSync(
    join(OUT_DIR, "tailwind-theme.mjs"),
    "// scripts/bundle.mjs tarafından üretildi — ELLE DÜZENLEME.\n" +
      `export const TAILWIND_THEME = ${JSON.stringify(theme)};\n`,
  );
  writeFileSync(
    join(OUT_DIR, "tailwind-theme.d.mts"),
    "export declare const TAILWIND_THEME: string;\n",
  );

  // Çekmece küçük resmi olan bloklar. Editör olmayan resmi istemesin
  // (her açılışta 404); yerine aynı boyda bir yer tutucu çiziyor.
  const thumbsDir = join(ROOT, "public", "thumbs");
  const thumbnails = existsSync(thumbsDir)
    ? readdirSync(thumbsDir)
        .filter((name) => name.endsWith(".webp"))
        .map((name) => name.slice(0, -".webp".length))
        .sort()
    : [];
  writeFileSync(
    join(OUT_DIR, "thumbnails.mjs"),
    "// scripts/bundle.mjs tarafından üretildi — ELLE DÜZENLEME.\n" +
      `export const THUMBNAILS = ${JSON.stringify(thumbnails)};\n`,
  );
  writeFileSync(
    join(OUT_DIR, "thumbnails.d.mts"),
    "export declare const THUMBNAILS: string[];\n",
  );

  const bytes = Object.values(files).reduce((n, c) => n + c.length, 0);
  console.log(
    `[bundle] ${Object.keys(files).length} dosya, ${(bytes / 1024).toFixed(1)} KB · ` +
      `${Object.keys(assets).length} public varlık · ` +
      `blok bağımlılığı: ${Object.keys(blockDeps).length ? JSON.stringify(blockDeps) : "yok"} · ` +
      `bloklar: ${Object.keys(registry).join(", ")}`,
  );
}

main();
