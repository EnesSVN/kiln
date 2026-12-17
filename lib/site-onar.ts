/**
 * Şemadan geçmeyen site kaydını onarmayı dener.
 *
 * Bozuk kayıt (elle düzenlenmiş JSON, eski sürümden kalan alan) kullanıcıya
 * yalnızca "JSON olarak indir" seçeneği bırakıyordu; indirilen dosya da aynı
 * şemaya takılıp geri yüklenemiyordu. Teknik olmayan kullanıcı için site
 * kaybolmuş oluyordu. Burada şemanın her sorunu tek tek, en az veri kaybıyla
 * gideriliyor ve yapılan her değişiklik listeleniyor:
 *
 * 1. Bozuk değerin aynı yerde bir varsayılanı varsa (tema rengi, font, başlık)
 *    varsayılana dönüyor.
 * 2. Sayfa adresi geçersizse ya da tekrar ediyorsa sayfaya yeni bir adres
 *    veriliyor; sayfa ve içeriği kalıyor.
 * 3. Alan isteğe bağlıysa siliniyor.
 * 4. Hâlâ geçmiyorsa sorunu taşıyan en içteki liste öğesi (blok, bağlantı,
 *    kendi bloğun) kaldırılıyor. Ana sayfa hiçbir zaman kaldırılmıyor.
 *
 * Onarılamayan kayıtta null dönüyor; çağıran "indir" seçeneğine düşüyor.
 *
 * STUDIO'YA AİT. Çıktı repo'suna gitmez.
 */
import { yeniKimlik } from "./kimlik";
import { ANA_SAYFA, sayfalaraTasi } from "./pages-core.mjs";
import { PRESETS } from "./presets";
import { SiteSchema } from "./schema";
import type { Site } from "./types";

export type OnarimIslemi = "varsayilan" | "adres" | "silindi" | "kaldirildi";
export type Onarim = { yol: string; islem: OnarimIslemi };

type Yol = PropertyKey[];

const nesneMi = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

/** Bozuk değerin yerine konabilecek varsayılanlar — yeni boş sitenin değerleri. */
const KOK_VARSAYILAN: Record<string, unknown> = {
  version: 2,
  meta: { title: "Site", description: "", lang: "tr" },
  tokens: PRESETS[0].tokens,
};

/** Yoldaki değerin varsayılanı; yoksa undefined. */
function varsayilanBul(yol: Yol): unknown {
  const [a, n, b, , c] = yol;
  if (yol.length === 1 && a === "id") return yeniKimlik();
  if (a === "pages" && typeof n === "number") {
    if (yol.length === 3 && b === "title") return `Sayfa ${n + 1}`;
    if (yol.length === 3 && b === "nodes") return [];
    if (yol.length === 5 && b === "nodes" && c === "id") return yeniKimlik();
    if (yol.length === 5 && b === "nodes" && c === "props") return {};
    return undefined;
  }
  return oku(KOK_VARSAYILAN, yol);
}

function oku(kok: unknown, yol: Yol): unknown {
  let v = kok;
  for (const k of yol) {
    if (v === null || typeof v !== "object") return undefined;
    v = (v as Record<PropertyKey, unknown>)[k];
  }
  return v;
}

function yaz(kok: unknown, yol: Yol, deger: unknown): boolean {
  const ebeveyn = oku(kok, yol.slice(0, -1));
  if (ebeveyn === null || typeof ebeveyn !== "object") return false;
  (ebeveyn as Record<PropertyKey, unknown>)[yol[yol.length - 1]] = deger;
  return true;
}

const ayniYol = (a: Yol, b: Yol) => a.length === b.length && a.every((k, i) => k === b[i]);

/** Anahtarı siler; anahtar zorunluysa (silince aynı yerde sorun kalıyorsa) dokunmaz. */
function sil(kok: unknown, yol: Yol): boolean {
  const ebeveyn = oku(kok, yol.slice(0, -1));
  if (!nesneMi(ebeveyn)) return false;
  const anahtar = yol[yol.length - 1] as string;
  if (!(anahtar in ebeveyn)) return false;
  const eski = ebeveyn[anahtar];
  delete ebeveyn[anahtar];
  const deneme = SiteSchema.safeParse(kok);
  if (!deneme.success && deneme.error.issues.some((s) => ayniYol(s.path as Yol, yol))) {
    ebeveyn[anahtar] = eski;
    return false;
  }
  return true;
}

/**
 * Ana sayfa yoksa ilk sayfa ana sayfa olur; birden çoksa fazlası yeni adres
 * alır. Hiç sayfa yoksa boş bir ana sayfa eklenir.
 */
function anaSayfayiDuzelt(kok: unknown): boolean {
  const sayfalar = oku(kok, ["pages"]);
  if (!Array.isArray(sayfalar)) return false;
  if (sayfalar.length === 0) {
    sayfalar.push({ slug: ANA_SAYFA, title: "Ana sayfa", nodes: [] });
    return true;
  }
  const analar = sayfalar
    .map((p, i) => (nesneMi(p) && p.slug === ANA_SAYFA ? i : -1))
    .filter((i) => i >= 0);
  if (analar.length === 0) {
    if (!nesneMi(sayfalar[0])) return false;
    sayfalar[0].slug = ANA_SAYFA;
    return true;
  }
  if (analar.length === 1) return false;
  for (const i of analar.slice(1)) yeniAdres(kok, ["pages", i, "slug"]);
  return true;
}

/** Yoldaki en içteki liste öğesini kaldırır. Ana sayfa korunur. */
function ogeyiKaldir(kok: unknown, yol: Yol): Yol | null {
  for (let i = yol.length - 1; i >= 0; i--) {
    if (typeof yol[i] !== "number") continue;
    const liste = oku(kok, yol.slice(0, i));
    if (!Array.isArray(liste)) continue;
    const oge = liste[yol[i] as number];
    if (yol[i - 1] === "pages" && i === 1 && nesneMi(oge) && oge.slug === ANA_SAYFA) return null;
    liste.splice(yol[i] as number, 1);
    return yol.slice(0, i + 1);
  }
  return null;
}

/** pages[i].slug sorunu: kullanılmayan "sayfa-N" adresi. */
function yeniAdres(kok: unknown, yol: Yol): boolean {
  if (yol.length !== 3 || yol[0] !== "pages" || yol[2] !== "slug") return false;
  const sayfalar = oku(kok, ["pages"]);
  if (!Array.isArray(sayfalar)) return false;
  const kullanilan = new Set(sayfalar.map((p) => (nesneMi(p) ? p.slug : undefined)));
  let n = (yol[1] as number) + 1;
  while (kullanilan.has(`sayfa-${n}`)) n++;
  return yaz(kok, yol, `sayfa-${n}`);
}

const yolMetni = (yol: Yol) => yol.map(String).join(".") || "(kök)";

export function siteyiOnar(ham: unknown): { site: Site; onarimlar: Onarim[] } | null {
  if (!nesneMi(ham)) return null;
  // Şemanın ön işlemi (1. sürüm -> sayfalar) burada da yapılıyor ki sorun
  // yolları bu kopyadaki yerleri göstersin.
  const kopya: unknown = sayfalaraTasi(JSON.parse(JSON.stringify(ham)));
  const onarimlar: Onarim[] = [];
  // Aynı yolda aynı işlem ikinci kez denenmez: döngüye girmesin.
  const denenen = new Set<string>();

  for (let tur = 0; tur < 200; tur++) {
    const sonuc = SiteSchema.safeParse(kopya);
    if (sonuc.success) return { site: sonuc.data as Site, onarimlar };

    const sorun = sonuc.error.issues[0];
    const yol = sorun.path as Yol;
    const anahtar = yolMetni(yol);
    const dene = (islem: OnarimIslemi, fn: () => boolean) => {
      if (denenen.has(`${islem}:${anahtar}`)) return false;
      denenen.add(`${islem}:${anahtar}`);
      if (!fn()) return false;
      onarimlar.push({ yol: anahtar, islem });
      return true;
    };

    if (yol.length === 1 && yol[0] === "pages" && dene("adres", () => anaSayfayiDuzelt(kopya))) continue;
    const varsayilan = varsayilanBul(yol);
    if (
      varsayilan !== undefined &&
      dene("varsayilan", () => yaz(kopya, yol, JSON.parse(JSON.stringify(varsayilan))))
    )
      continue;
    if (dene("adres", () => yeniAdres(kopya, yol))) continue;
    if (dene("silindi", () => sil(kopya, yol))) continue;
    const kaldirilan = ogeyiKaldir(kopya, yol);
    if (kaldirilan) {
      onarimlar.push({ yol: yolMetni(kaldirilan), islem: "kaldirildi" });
      continue;
    }
    return null;
  }
  return null;
}
