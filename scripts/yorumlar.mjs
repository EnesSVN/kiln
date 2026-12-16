/**
 * Çıktıya giden dosyalardaki yorumları bulur ve çeviri tablosunu okur.
 *
 * İndirilen projenin yorumları sitenin dilinde çıkıyor: kaynaktaki yorumlar
 * Türkçe, İngilizceleri scripts/yorumlar.en.txt'te. Kod hiç değişmiyor —
 * yalnızca yorum aralıkları yer değiştiriyor ve verify:export bunu ayrıca
 * doğruluyor (yorumsuz kod iki dilde de bayt bayt aynı).
 *
 * STUDIO'YA AİT, Node'da koşar (typescript devDependency). Tarayıcıya giden
 * tek şey bundle.mjs'in buradan hesapladığı hazır aralıklar; TypeScript
 * derleyicisi editör paketine girmez.
 *
 * Kullananlar: scripts/bundle.mjs, scripts/i18n-check.mjs,
 * scripts/verify-export.mjs.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const TABLO_YOLU = "scripts/yorumlar.en.txt";

/** Dosyanın yorum sözdizimi — .tpl uzantısı atılarak bakılır. */
export function yorumTuru(yol) {
  const ad = yol.replace(/\.tpl$/, "");
  if (/\.(ts|tsx|mjs|js)$/.test(ad)) return "ts";
  if (/\.astro$/.test(ad)) return "astro";
  if (/\.css$/.test(ad)) return "css";
  if (/(^|\/)(env\.example|gitignore)$/.test(ad)) return "hash";
  return null;
}

/** Kaynakta konumun bulunduğu satırın başı. */
function satirBasi(src, pos) {
  return src.lastIndexOf("\n", pos - 1) + 1;
}

/**
 * TypeScript yorum aralıkları.
 *
 * Tarayıcıdaki gibi regex ile değil, derleyicinin ağacıyla: "https://" içeren
 * dizeler, // içeren düzenli ifadeler ve JSX metni yorum sanılmasın. Ağaçtaki
 * her düğümün ve sözcüğün önündeki/arkasındaki boşluk taranıyor, sonra dize
 * ve JSX metni içine düşen yanlış eşleşmeler ayıklanıyor.
 */
function tsAraliklari(src, yol) {
  const ad = yol.replace(/\.tpl$/, "");
  const tur = ad.endsWith(".tsx") ? ts.ScriptKind.TSX : ad.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.JS;
  const sf = ts.createSourceFile(ad, src, ts.ScriptTarget.Latest, true, tur);

  const bulunan = new Map();
  const yasak = [];
  const ekle = (araliklar) => {
    for (const r of araliklar ?? []) bulunan.set(r.pos, r);
  };
  const metinMi = (n) =>
    ts.isJsxText(n) ||
    ts.isStringLiteral(n) ||
    ts.isNoSubstitutionTemplateLiteral(n) ||
    ts.isTemplateHead(n) ||
    ts.isTemplateMiddle(n) ||
    ts.isTemplateTail(n) ||
    ts.isRegularExpressionLiteral(n);

  const gez = (node) => {
    // JSDoc ağacı yorumun KENDİSİ: içindeki tip ifadelerinin dizeleri
    // ("import('next')") yasak bölge sayılırsa yorum ayıklanırdı.
    if (node.kind >= ts.SyntaxKind.FirstJSDocNode && node.kind <= ts.SyntaxKind.LastJSDocNode) return;
    if (metinMi(node)) yasak.push([node.getStart(sf), node.end]);
    else ekle(ts.getLeadingCommentRanges(src, node.pos));
    ekle(ts.getTrailingCommentRanges(src, node.end));
    for (const c of node.getChildren(sf)) gez(c);
  };
  gez(sf);

  return [...bulunan.values()]
    .filter((r) => !yasak.some(([a, b]) => r.pos < b && r.end > a))
    .map((r) => ({ start: r.pos, end: r.end, tek: r.kind === ts.SyntaxKind.SingleLineCommentTrivia }))
    .sort((a, b) => a.start - b.start);
}

/**
 * .astro: yalnızca baştaki --- ... --- arasındaki TypeScript. Şablonlarda
 * yorum o bölümde tutuluyor; HTML kısmındaki yorum her ziyaretçinin
 * sayfasına giderdi.
 */
function astroAraliklari(src) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(src);
  if (!m) return [];
  const bas = m.index + m[0].indexOf(m[1]);
  return tsAraliklari(m[1], "on-madde.ts").map((r) => ({ ...r, start: r.start + bas, end: r.end + bas }));
}

/** CSS: dize dışındaki her /* ... *\/ bir yorum. */
function cssAraliklari(src) {
  const out = [];
  let tirnak = null;
  for (let i = 0; i < src.length; i += 1) {
    const c = src[i];
    if (tirnak) {
      if (c === "\\") i += 1;
      else if (c === tirnak) tirnak = null;
      continue;
    }
    if (c === '"' || c === "'") tirnak = c;
    else if (c === "/" && src[i + 1] === "*") {
      const son = src.indexOf("*/", i + 2);
      if (son === -1) throw new Error("[yorumlar] kapanmayan CSS yorumu");
      out.push({ start: i, end: son + 2, tek: false });
      i = son + 1;
    }
  }
  return out;
}

/** # ile başlayan satırlar (.env.example, .gitignore). */
function hashAraliklari(src) {
  const out = [];
  const re = /^[ \t]*#.*$/gm;
  let m;
  while ((m = re.exec(src)) !== null) {
    const bas = m.index + m[0].indexOf("#");
    out.push({ start: bas, end: m.index + m[0].length, tek: true });
  }
  return out;
}

/**
 * Dosyadaki çeviri birimleri: { start, end, girinti, metin }.
 *
 * Alt alta duran // satırları TEK birim sayılır: cümleler satırlara bölünüyor,
 * satır satır çevirmek yarım cümleler üretirdi. metin girintisi atılmış
 * haliyle tutulur; tablo da bu biçimde yazılıyor.
 */
export function yorumBirimleri(src, yol) {
  const tur = yorumTuru(yol);
  if (!tur) return [];
  const araliklar =
    tur === "ts"
      ? tsAraliklari(src, yol)
      : tur === "astro"
        ? astroAraliklari(src)
        : tur === "css"
          ? cssAraliklari(src)
          : hashAraliklari(src);

  const birimler = [];
  for (const r of araliklar) {
    const kendiSatiri = /^[ \t]*$/.test(src.slice(satirBasi(src, r.start), r.start));
    const sutun = r.start - satirBasi(src, r.start);
    const onceki = birimler[birimler.length - 1];
    if (
      onceki &&
      onceki.tek &&
      r.tek &&
      onceki.kendiSatiri &&
      kendiSatiri &&
      onceki.sutun === sutun &&
      /^[ \t]*\r?\n[ \t]*$/.test(src.slice(onceki.end, r.start))
    ) {
      onceki.end = r.end;
      continue;
    }
    birimler.push({ ...r, sutun, kendiSatiri });
  }

  return birimler.map((b) => {
    const bas = satirBasi(src, b.start);
    const onu = src.slice(bas, b.start);
    // Sonraki satırların girintisi: yorumun bulunduğu satırın girintisi.
    // {/* ... */} gibi kodun arkasından başlayan yorumlarda kapanış satırı
    // sütuna değil satıra hizalı; sütunu esas almak onu kaydırıyordu.
    const girinti = onu.match(/^[ \t]*/)[0];
    return { start: b.start, end: b.end, girinti, metin: girintisiz(src.slice(b.start, b.end), girinti) };
  });
}

/**
 * Girintiyi atar, satır sonu boşluklarını da: tabloyu açan bir editör onları
 * kendiliğinden silebiliyor, anahtar yine de eşleşsin.
 */
function girintisiz(metin, girinti) {
  return metin
    .split("\n")
    .map((satir, i) => (i > 0 && satir.startsWith(girinti) ? satir.slice(girinti.length) : satir).trimEnd())
    .join("\n");
}

export function girintile(metin, girinti) {
  return metin
    .split("\n")
    .map((satir, i) => (i > 0 && satir ? girinti + satir : satir))
    .join("\n");
}

/**
 * scripts/yorumlar.en.txt -> Map<yol, Map<türkçe, ingilizce>>
 *
 * Biçim:
 *   === blocks/CTA/CTA.tsx
 *   --- tr
 *   // Türkçe yorum
 *   --- en
 *   // English comment
 *
 * İlk "===" satırından önceki her şey açıklama. Metinlerin sonundaki boş
 * satırlar atılır, aradaki boş satırlar korunur.
 */
export function tabloyuOku(metin = readFileSync(join(ROOT, TABLO_YOLU), "utf8")) {
  const tablo = new Map();
  let dosya = null;
  let alan = null;
  let tr = [];
  let en = [];
  const kapat = () => {
    if (!dosya || alan === null) return;
    const t = tr.map((x) => x.trimEnd()).join("\n").replace(/\s+$/, "");
    const e = en.map((x) => x.trimEnd()).join("\n").replace(/\s+$/, "");
    if (!t || !e) throw new Error(`[yorumlar] ${dosya}: boş çeviri çifti:\n${t || e}`);
    if (!tablo.has(dosya)) tablo.set(dosya, new Map());
    if (tablo.get(dosya).has(t)) throw new Error(`[yorumlar] ${dosya}: aynı yorum iki kez:\n${t}`);
    tablo.get(dosya).set(t, e);
    tr = [];
    en = [];
    alan = null;
  };

  for (const satir of metin.split("\n")) {
    if (satir.startsWith("=== ")) {
      kapat();
      dosya = satir.slice(4).trim();
    } else if (satir === "--- tr") {
      kapat();
      alan = "tr";
    } else if (satir === "--- en") {
      if (alan !== "tr") throw new Error(`[yorumlar] ${dosya}: "--- en" önünde "--- tr" yok`);
      alan = "en";
    } else if (alan === "tr") tr.push(satir);
    else if (alan === "en") en.push(satir);
  }
  kapat();
  return tablo;
}

/** Çevirinin, yerine geçtiği yorumla aynı sözdiziminde ve kapalı olduğunu denetler. */
export function ceviriHatasi(tr, en, yol) {
  const satirlar = en.split("\n");
  if (en.includes("{{")) return "{{ şablon değişkeni sanılır";
  if (yorumTuru(yol) === "hash") {
    return satirlar.every((s) => s.trimStart().startsWith("#")) ? null : "her satır # ile başlamalı";
  }
  if (tr.startsWith("//")) {
    return satirlar.every((s) => s.trimStart().startsWith("//")) ? null : "her satır // ile başlamalı";
  }
  if (!en.startsWith("/*") || !en.endsWith("*/")) return "/* ile başlayıp */ ile bitmeli";
  if (en.slice(2, -2).includes("*/")) return "ortada */ var, yorum erken kapanır";
  return null;
}

/**
 * Bir dosyanın İngilizce yorum değişiklikleri: [[start, end, metin], ...]
 * ve çevirisi bulunmayan yorumlar. Metin girintisi verilmiş, yerine
 * konmaya hazır haldedir.
 */
export function dosyaCevirisi(src, yol, tablo) {
  const ceviriler = tablo.get(yol) ?? new Map();
  const degisiklikler = [];
  const eksik = [];
  const kullanilan = new Set();
  for (const b of yorumBirimleri(src, yol)) {
    const en = ceviriler.get(b.metin);
    if (en === undefined) {
      eksik.push(b.metin);
      continue;
    }
    kullanilan.add(b.metin);
    const hata = ceviriHatasi(b.metin, en, yol);
    if (hata) throw new Error(`[yorumlar] ${yol}: ${hata}:\n${en}`);
    degisiklikler.push([b.start, b.end, girintile(en, b.girinti)]);
  }
  const fazla = [...ceviriler.keys()].filter((k) => !kullanilan.has(k));
  return { degisiklikler, eksik, fazla };
}
