/**
 * Yazı metni — düz metinden paragraf, başlık, liste ve alıntı.
 *
 * Neden tam bir Markdown kütüphanesi değil? Kullanıcı bir yazıyı paneldeki
 * kutuya yazıyor; ihtiyacı birkaç işaret: boş satır yeni paragraf, "## "
 * ara başlık, "- " madde, "1. " sıralı madde, "> " alıntı, **kalın**,
 * *eğik* ve [bağlantı](adres). Bu kadarı için yeni paket eklemek, çıktı
 * repo'suna da bir bağımlılık taşımak demekti.
 *
 * HTML ÜRETMİYOR: sonuç bir ağaç, blok onu React elemanlarına çeviriyor.
 * Metindeki "<script>" ekranda harf olarak görünür, sayfaya girmez.
 */

export type Inline =
  | { type: "text"; text: string }
  | { type: "strong"; children: Inline[] }
  | { type: "em"; children: Inline[] }
  | { type: "link"; href: string; children: Inline[] };

export type RichBlock =
  | { type: "p"; children: Inline[] }
  | { type: "h2"; children: Inline[] }
  | { type: "h3"; children: Inline[] }
  | { type: "ul"; items: Inline[][] }
  /** start: ilk maddenin numarası; 1 değilse <ol start> ile korunur. */
  | { type: "ol"; items: Inline[][]; start?: number }
  | { type: "quote"; children: Inline[] };

const BULLET = /^[-*]\s+/;
const ORDERED = /^(\d{1,9})[.)]\s+/;

/**
 * Sıra sayısıyla başlayan satır ("19. yüzyılda", "3. katta") Türkçede
 * olağan; her biri listeye dönerse 1'den başlayan bir liste çıkıyor ve
 * anlam değişiyordu. Satır yalnızca şu durumlarda sıralı madde sayılır:
 * süren bir sıralı listenin içindeyse, numarası 1 ise ya da hemen altındaki
 * satır da sıralı maddeyse. Paragrafın ortasında ise ancak 1 ile başlayan
 * liste paragrafı böler. Listenin numarası 1'den başlamıyorsa korunur.
 */
function isOrdered(lines: string[], i: number, inList: boolean, inParagraph: boolean): boolean {
  const m = ORDERED.exec(lines[i]);
  if (!m) return false;
  if (inList) return true;
  const n = Number(m[1]);
  if (inParagraph) return n === 1;
  if (n === 1) return true;
  return ORDERED.test(lines[i + 1]?.trim() ?? "");
}

/** Metni bloklara böler. Boş metin boş liste. */
export function parseRichText(text: string): RichBlock[] {
  const blocks: RichBlock[] = [];
  let paragraphClass: string[] = [];
  // "as": TS, kapanışta (bosalt) atanan değişkeni döngüde null'a daraltmasın.
  let list = null as { type: "ul" | "ol"; items: string[]; start: number } | null;
  let quote: string[] = [];

  const flush = () => {
    if (paragraphClass.length) blocks.push({ type: "p", children: parseInline(paragraphClass.join(" ")) });
    if (list?.type === "ol" && list.start !== 1) {
      blocks.push({ type: "ol", items: list.items.map(parseInline), start: list.start });
    } else if (list) blocks.push({ type: list.type, items: list.items.map(parseInline) });
    if (quote.length) blocks.push({ type: "quote", children: parseInline(quote.join(" ")) });
    paragraphClass = [];
    list = null;
    quote = [];
  };

  const lines = String(text ?? "").replace(/\r\n?/g, "\n").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) {
      flush();
      continue;
    }
    const title = /^(#{2,3})\s+(.*)$/.exec(line);
    if (title) {
      flush();
      blocks.push({ type: title[1].length === 2 ? "h2" : "h3", children: parseInline(title[2]) });
      continue;
    }
    const kind: "ul" | "ol" | null = BULLET.test(line)
      ? "ul"
      : isOrdered(lines, i, list?.type === "ol", paragraphClass.length > 0)
        ? "ol"
        : null;
    if (kind) {
      if (!list || list.type !== kind) {
        flush();
        list = { type: kind, items: [], start: kind === "ol" ? Number(ORDERED.exec(line)![1]) : 1 };
      }
      list.items.push(line.replace(kind === "ul" ? BULLET : ORDERED, ""));
      continue;
    }
    if (line.startsWith(">")) {
      if (!quote.length) flush();
      quote.push(line.replace(/^>\s?/, ""));
      continue;
    }
    // Listenin ya da alıntının hemen altındaki düz satır onlara ait değil.
    if (list || quote.length) flush();
    paragraphClass.push(line);
  }
  flush();
  return blocks;
}

/**
 * Bağlantı adresi güvenli mi? javascript: ve data: gibi şemalar tıklanınca
 * kod çalıştırabiliyor; yalnızca web, e-posta, telefon ve site içi adresler.
 */
export function safeHref(href: string): string | null {
  const h = href.trim();
  // Tarayıcı "\" işaretini "/" sayıyor, sekme ve satır sonunu siliyor:
  // "/\evil.com" ya da "/<sekme>/evil.com" başka bir siteye gidiyor.
  if (/[\\\u0000-\u001f\u007f]/.test(h)) return null;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(h)) return h;
  if (h.startsWith("/") && !h.startsWith("//")) return h;
  if (h.startsWith("#")) return h;
  return null;
}

// "y" bayrağı: desen yalnızca lastIndex'te arar; metni her adımda
// kesip kopyalamak uzun yazıda işi karesel yapıyordu.
const BOLD = /\*\*(.+?)\*\*(?!\*)/y;
const ITALIC = /\*(?!\s)(.+?)(?<!\s)\*/y;
// Adres bir kat ayraç taşıyabilir: "https://tr.wikipedia.org/wiki/Kiln_(fırın)".
const LINK = /\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/y;
const MARKUP_CHARS = /[*[]/g;

/** **kalın**, *eğik* ve [metin](adres). İç içe kalın-eğik çalışıyor. */
export function parseInline(text: string): Inline[] {
  const result: Inline[] = [];
  let plain = "";
  const write = () => {
    if (plain) result.push({ type: "text", text: plain });
    plain = "";
  };
  const attempt = (pattern: RegExp, i: number) => {
    pattern.lastIndex = i;
    return pattern.exec(text);
  };

  let i = 0;
  while (i < text.length) {
    // (?!\*): "**kalın *eğik***" içteki eğiği kapatan yıldızı kalına vermesin.
    const bold = attempt(BOLD, i);
    if (bold) {
      write();
      result.push({ type: "strong", children: parseInline(bold[1]) });
      i += bold[0].length;
      continue;
    }
    const italic = attempt(ITALIC, i);
    if (italic) {
      write();
      result.push({ type: "em", children: parseInline(italic[1]) });
      i += italic[0].length;
      continue;
    }
    const link = attempt(LINK, i);
    if (link) {
      const href = safeHref(link[2]);
      write();
      // Güvensiz adres: yazı kalıyor, bağlantı gidiyor.
      result.push(
        href
          ? { type: "link", href, children: parseInline(link[1]) }
          : { type: "text", text: link[1] },
      );
      i += link[0].length;
      continue;
    }
    // İşaret olmayan harfleri tek seferde al: sıradaki "*" ya da "["e atla.
    MARKUP_CHARS.lastIndex = i + 1;
    const nextValue = MARKUP_CHARS.exec(text);
    const last = nextValue ? nextValue.index : text.length;
    plain += text.slice(i, last);
    i = last;
  }
  write();
  return result;
}
