#!/usr/bin/env node
/**
 * Çeviri denetimi.
 *
 * puck/*.config.ts içindeki her `label:` değerinin lib/i18n.ts · ETIKET
 * tablosunda karşılığı olmalı. Karşılığı olmayan etiket İngilizce arayüzde
 * Türkçe görünür — sessiz kalmasın diye burada kırılıyor.
 *
 * İkinci iş: indirilen projeye giden her yorumun scripts/comments.en.txt
 * içinde İngilizcesi olmalı, tabloda da artık kaynakta bulunmayan yorum
 * kalmamalı. Yorumu değiştirip çeviriyi unutan, burada dosya adıyla görür.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { shippedLib } from "./shipped-files.mjs";
import { translateFile, readTable, TABLE_PATH } from "./comments.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = readFileSync(join(ROOT, "lib", "i18n.ts"), "utf8");

// ETIKET bloğundaki anahtarlar
const labelsStart = src.indexOf("export const LABELS");
const block = src.slice(labelsStart, src.indexOf("\n};", labelsStart));
const table = new Set(
  [...block.matchAll(/^\s{2}(?:"([^"]+)"|([A-Za-zÇĞİÖŞÜçğıöşü_][\wÇĞİÖŞÜçğıöşü]*)):/gm)].map(
    (m) => m[1] ?? m[2],
  ),
);

/**
 * defaultProps içindeki `label:` bir arayüz etiketi değil, blok İÇERİĞİ —
 * gezinme bağlantısının yazısı, düğmenin üstündeki söz. Çevrilmez; kullanıcı
 * onu zaten kendi diliyle değiştiriyor. Varsayılanlar İngilizceye dönünce
 * denetim sekiz tanesini "çevirisi yok" diye işaretledi.
 */
function stripDefaults(code) {
  let output = "";
  let i = 0;
  for (;;) {
    const m = /default(?:Item)?Props\s*:\s*\{/.exec(code.slice(i));
    if (!m) return output + code.slice(i);
    output += code.slice(i, i + m.index);
    let depth = 0;
    let j = i + m.index + m[0].length - 1;
    for (; j < code.length; j += 1) {
      if (code[j] === "{") depth += 1;
      else if (code[j] === "}" && (depth -= 1) === 0) break;
    }
    i = j + 1;
  }
}

const missing = new Map();
// .config.tsx de: blog.config.tsx tuval sarmalayıcısı taşıdığı için tsx.
for (const f of readdirSync(join(ROOT, "puck")).filter((f) => /\.config\.tsx?$/.test(f))) {
  const s = stripDefaults(readFileSync(join(ROOT, "puck", f), "utf8"));
  for (const m of s.matchAll(/label: "([^"]+)"/g)) {
    if (!table.has(m[1])) missing.set(m[1], f);
  }
  // Dizi öğesinin boş özetteki yedek adı da arayüzde görünüyor.
  for (const m of s.matchAll(/getItemSummary:[^\n]*\|\| "([^"]+)"/g)) {
    if (!table.has(m[1])) missing.set(m[1], f);
  }
}

/**
 * Kabuk denetimi YAPISAL — Türkçe harf aramıyor.
 *
 * Arıyordu ve kaçırdı: bildirim çubuğunun kapatma düğmesi "Kapat" yazıyordu,
 * içinde tek bir Türkçe karakter olmadığı için denetim "tam" diyordu. Aynı
 * kör nokta "Sil", "Yeni", "slayta git" için de geçerliydi.
 *
 * Yeni kural dilden bağımsız: kullanıcıya görünen bir dize KAYNAKTA
 * yazamaz. Nereden geldiğine bakılıyor — ui(), alan(), bt() ya da bir
 * değişken olmalı. Böylece İngilizce sabit dizeler de yakalanıyor.
 */
/**
 * Elle yazılmış liste değil: yeni bir panel eklenince denetim dışında
 * kalıyordu. Editörün ve önizlemenin bütün bileşenleri, puck/ içindeki
 * her .tsx, alanlar ve kayıt katmanı.
 */
function tree(directory) {
  return readdirSync(join(ROOT, directory)).flatMap((name) => {
    const path = `${directory}/${name}`;
    return statSync(join(ROOT, path)).isDirectory() ? tree(path) : [path];
  });
}
const SHELL_FILES = [
  ...tree("app/edit"),
  ...tree("app/preview"),
  ...tree("puck"),
  "lib/storage.ts",
].filter(
  (f) =>
    !/\.config\.tsx?$/.test(f) &&
    (/\.tsx$/.test(f) || f === "lib/storage.ts" || f.startsWith("puck/fields/")),
);

/** Kullanıcıya metin taşıyan öznitelikler. */
const TEXT_ATTRIBUTES = ["title", "aria-label", "aria-description", "placeholder", "alt"];
/** Çeviriden geldiğini gösteren çağrılar. */
const TRANSLATION_CALL = /\b(ui|fieldText|bt|LABELS|BLOCK_DESCRIPTIONS|CATEGORY)\s*[([]/;
/**
 * Çevrilecek metin OLMAYAN değerler: sayı (görüş alanı genişliği), adres,
 * dosya yolu, teknik belirteç. Bunlar dilden bağımsız.
 */
const UNTRANSLATABLE = /^(\d+|https?:\/\/\S*|\/[\w./-]*|[\w.-]+\.(svg|png|webp|json|ts|tsx)|Kiln[\s—-]*\w*)$/;

const shell = [];
for (const file of SHELL_FILES) {
  const withoutCode = readFileSync(join(ROOT, file), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

  // 1) JSX metin düğümü: >Merhaba< gibi. {ui(...)} sarmalı olan sorun değil.
  //    `=>` ok işlevi de ">" üretiyor; onu dışarıda tutmak için önündeki
  //    karakter kontrol ediliyor.
  for (const m of withoutCode.matchAll(/(^|[^=!<>])>\s*([A-Za-zÇĞİÖŞÜçğıöşü][^<>{}\n]{1,80}?)\s*</gm)) {
    const text = m[2].trim();
    if (!/[A-Za-zÇĞİÖŞÜçğıöşü]{2}/.test(text)) continue;
    shell.push(`${file}: JSX metni "${text}"`);
  }

  // 2) Metin taşıyan öznitelikte düz dize
  for (const attr of TEXT_ATTRIBUTES) {
    for (const m of withoutCode.matchAll(new RegExp(`${attr}="([^"]{2,})"`, "g"))) {
      if (UNTRANSLATABLE.test(m[1])) continue;
      shell.push(`${file}: ${attr}="${m[1]}"`);
    }
  }

  // 3) confirm/alert/prompt'a düz dize
  for (const m of withoutCode.matchAll(/\b(?:window\.)?(confirm|alert|prompt)\(\s*(["'`])/g)) {
    shell.push(`${file}: ${m[1]}() düz dize alıyor`);
  }

  // 4) Bildirim/hata nesnelerinde düz dize
  for (const m of withoutCode.matchAll(/\b(title|detail|message|label)\s*:\s*(["'])([^"']{2,})\2/g)) {
    // "${tr ? ... : ...}": dile göre seçilen bir örnek kodun içi (CustomBlocksPanel).
    if (TRANSLATION_CALL.test(m[3]) || UNTRANSLATABLE.test(m[3]) || m[3].startsWith("${")) continue;
    shell.push(`${file}: ${m[1]}: "${m[3]}"`);
  }
}

if (shell.length) {
  console.error(`[i18n] editör kabuğunda ${shell.length} sabit Türkçe dize var:`);
  shell.forEach((k) => console.error(`  · ${k}`));
  process.exit(1);
}

if (missing.size) {
  console.error(`[i18n] ${missing.size} etiketin İngilizce karşılığı yok (lib/i18n.ts · ETIKET):`);
  for (const [label, file] of missing) console.error(`  · "${label}"  (${file})`);
  process.exit(1);
}

// Turkish translations of the comments in shipped files
function files(directory) {
  return readdirSync(join(ROOT, directory)).flatMap((name) => {
    const path = `${directory}/${name}`;
    return statSync(join(ROOT, path)).isDirectory() ? files(path) : [path];
  });
}
const toTranslate = [
  ...files("blocks").filter((f) => f !== "blocks/index.ts"),
  ...new Set([...shippedLib(), ...shippedLib(undefined, "astro")]),
  ...files("template"),
];
const commentTable = readTable();
const commentIssues = [];
let commentCount = 0;
for (const f of toTranslate) {
  let result;
  try {
    result = translateFile(readFileSync(join(ROOT, f), "utf8"), f, commentTable);
  } catch (e) {
    commentIssues.push(e.message);
    continue;
  }
  commentCount += result.changes.length;
  for (const m of result.missing) commentIssues.push(`${f}: no Turkish translation → ${m.split("\n")[0]}`);
  for (const m of result.extra) commentIssues.push(`${f}: no longer in the source → ${m.split("\n")[0]}`);
}
for (const f of commentTable.keys()) {
  if (!toTranslate.includes(f)) commentIssues.push(`${f}: in the table but not a shipped file`);
}
if (commentIssues.length) {
  console.error(`[i18n] ${commentIssues.length} comment issues (${TABLE_PATH}):`);
  commentIssues.forEach((k) => console.error(`  · ${k}`));
  process.exit(1);
}

console.log(`[i18n] ${table.size} etiket · config dosyalarındaki tüm etiketlerin karşılığı var`);
console.log(`[i18n] ${commentCount} comments · every shipped comment has a Turkish translation`);
