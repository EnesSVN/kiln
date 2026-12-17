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

const MADDE = /^[-*]\s+/;
const SIRALI = /^(\d{1,9})[.)]\s+/;

/**
 * Sıra sayısıyla başlayan satır ("19. yüzyılda", "3. katta") Türkçede
 * olağan; her biri listeye dönerse 1'den başlayan bir liste çıkıyor ve
 * anlam değişiyordu. Satır yalnızca şu durumlarda sıralı madde sayılır:
 * süren bir sıralı listenin içindeyse, numarası 1 ise ya da hemen altındaki
 * satır da sıralı maddeyse. Paragrafın ortasında ise ancak 1 ile başlayan
 * liste paragrafı böler. Listenin numarası 1'den başlamıyorsa korunur.
 */
function siraliMi(satirlar: string[], i: number, listede: boolean, paragrafta: boolean): boolean {
  const m = SIRALI.exec(satirlar[i]);
  if (!m) return false;
  if (listede) return true;
  const n = Number(m[1]);
  if (paragrafta) return n === 1;
  if (n === 1) return true;
  return SIRALI.test(satirlar[i + 1]?.trim() ?? "");
}

/** Metni bloklara böler. Boş metin boş liste. */
export function parseRichText(metin: string): RichBlock[] {
  const bloklar: RichBlock[] = [];
  let paragraf: string[] = [];
  // "as": TS, kapanışta (bosalt) atanan değişkeni döngüde null'a daraltmasın.
  let liste = null as { type: "ul" | "ol"; items: string[]; start: number } | null;
  let alinti: string[] = [];

  const bosalt = () => {
    if (paragraf.length) bloklar.push({ type: "p", children: parseInline(paragraf.join(" ")) });
    if (liste?.type === "ol" && liste.start !== 1) {
      bloklar.push({ type: "ol", items: liste.items.map(parseInline), start: liste.start });
    } else if (liste) bloklar.push({ type: liste.type, items: liste.items.map(parseInline) });
    if (alinti.length) bloklar.push({ type: "quote", children: parseInline(alinti.join(" ")) });
    paragraf = [];
    liste = null;
    alinti = [];
  };

  const satirlar = String(metin ?? "").replace(/\r\n?/g, "\n").split("\n");
  for (let i = 0; i < satirlar.length; i++) {
    const satir = satirlar[i].trim();
    if (!satir) {
      bosalt();
      continue;
    }
    const baslik = /^(#{2,3})\s+(.*)$/.exec(satir);
    if (baslik) {
      bosalt();
      bloklar.push({ type: baslik[1].length === 2 ? "h2" : "h3", children: parseInline(baslik[2]) });
      continue;
    }
    const tur: "ul" | "ol" | null = MADDE.test(satir)
      ? "ul"
      : siraliMi(satirlar, i, liste?.type === "ol", paragraf.length > 0)
        ? "ol"
        : null;
    if (tur) {
      if (!liste || liste.type !== tur) {
        bosalt();
        liste = { type: tur, items: [], start: tur === "ol" ? Number(SIRALI.exec(satir)![1]) : 1 };
      }
      liste.items.push(satir.replace(tur === "ul" ? MADDE : SIRALI, ""));
      continue;
    }
    if (satir.startsWith(">")) {
      if (!alinti.length) bosalt();
      alinti.push(satir.replace(/^>\s?/, ""));
      continue;
    }
    // Listenin ya da alıntının hemen altındaki düz satır onlara ait değil.
    if (liste || alinti.length) bosalt();
    paragraf.push(satir);
  }
  bosalt();
  return bloklar;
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
const KALIN = /\*\*(.+?)\*\*(?!\*)/y;
const EGIK = /\*(?!\s)(.+?)(?<!\s)\*/y;
// Adres bir kat ayraç taşıyabilir: "https://tr.wikipedia.org/wiki/Kiln_(fırın)".
const BAGLANTI = /\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/y;
const ISARET = /[*[]/g;

/** **kalın**, *eğik* ve [metin](adres). İç içe kalın-eğik çalışıyor. */
export function parseInline(metin: string): Inline[] {
  const sonuc: Inline[] = [];
  let duz = "";
  const yaz = () => {
    if (duz) sonuc.push({ type: "text", text: duz });
    duz = "";
  };
  const dene = (desen: RegExp, i: number) => {
    desen.lastIndex = i;
    return desen.exec(metin);
  };

  let i = 0;
  while (i < metin.length) {
    // (?!\*): "**kalın *eğik***" içteki eğiği kapatan yıldızı kalına vermesin.
    const kalin = dene(KALIN, i);
    if (kalin) {
      yaz();
      sonuc.push({ type: "strong", children: parseInline(kalin[1]) });
      i += kalin[0].length;
      continue;
    }
    const egik = dene(EGIK, i);
    if (egik) {
      yaz();
      sonuc.push({ type: "em", children: parseInline(egik[1]) });
      i += egik[0].length;
      continue;
    }
    const baglanti = dene(BAGLANTI, i);
    if (baglanti) {
      const href = safeHref(baglanti[2]);
      yaz();
      // Güvensiz adres: yazı kalıyor, bağlantı gidiyor.
      sonuc.push(
        href
          ? { type: "link", href, children: parseInline(baglanti[1]) }
          : { type: "text", text: baglanti[1] },
      );
      i += baglanti[0].length;
      continue;
    }
    // İşaret olmayan harfleri tek seferde al: sıradaki "*" ya da "["e atla.
    ISARET.lastIndex = i + 1;
    const sonraki = ISARET.exec(metin);
    const son = sonraki ? sonraki.index : metin.length;
    duz += metin.slice(i, son);
    i = son;
  }
  yaz();
  return sonuc;
}
