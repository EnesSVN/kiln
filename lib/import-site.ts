import JSZip from "jszip";
import { blocks } from "@/blocks";
import {
  GORSEL_ONEK,
  GeriYuklemeHatasi,
  ZIP_SINIRI,
  kullanilanGorseller,
  type GeriYuklemeSonucu,
  gorselleriGom,
  kimlikVer,
  projeKoku,
  siteyiDogrulaVeOnar,
} from "./import-core";
import type { Onarim } from "./site-onar";
import { dosyalardanOzelBloklar } from "./ozel-blok-core.mjs";
import { listSites } from "./storage";
import { yeniKimlik } from "./kimlik";

/**
 * Dosyadan siteyi editöre geri alır: studio'nun "JSON indir" dosyası,
 * indirilen projenin content/site.json'ı (eski zip'lerde content/page.json)
 * ya da projenin zip'inin tamamı. Tek sayfalık eski dosyalar şemada çok
 * sayfalı biçime çevriliyor (lib/pages-core.mjs · sayfalaraTasi).
 *
 * Studio'ya ait, çıktıya GİTMEZ. Asıl iş lib/import-core.ts'te.
 */

/** Zip dosyaları "PK\x03\x04" ile başlar; uzantıya güvenmiyoruz. */
async function zipMi(file: File): Promise<boolean> {
  const bas = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  return bas[0] === 0x50 && bas[1] === 0x4b && bas[2] === 0x03 && bas[3] === 0x04;
}

function jsonCoz(metin: string): unknown {
  try {
    return JSON.parse(metin);
  } catch (err) {
    throw new GeriYuklemeHatasi("importBadJson", err instanceof Error ? err.message : String(err));
  }
}

/** JSZip'in açılmış boyutu (iç alan; yoksa bilinmiyor). */
function acikBoyut(dosya: JSZip.JSZipObject): number | undefined {
  const boyut = (dosya as unknown as { _data?: { uncompressedSize?: unknown } })._data?.uncompressedSize;
  return typeof boyut === "number" ? boyut : undefined;
}

async function zipten(file: File): Promise<{ ham: unknown; gorseller: Map<string, string> }> {
  if (file.size > ZIP_SINIRI.boyut) throw new GeriYuklemeHatasi("importTooLarge");
  const zip = await JSZip.loadAsync(file);
  const yollar = Object.keys(zip.files).filter((y) => !zip.files[y].dir);
  if (yollar.length > ZIP_SINIRI.dosya) throw new GeriYuklemeHatasi("importTooLarge");
  const bulunan = projeKoku(yollar);
  if (bulunan === null) throw new GeriYuklemeHatasi("importNoPage");
  const { kok, dosya } = bulunan;

  const ham = jsonCoz(await zip.file(`${kok}${dosya}`)!.async("string"));

  // Yalnızca public/images/ — export'un studio'dan taşıdığı görseller.
  // public/demo gibi diğer yollar studio'nun kendi public/ klasöründe de var.
  // Yalnızca sitede geçen görseller açılıyor; toplam açılmış boyut sınırlı.
  const gerekli = kullanilanGorseller(ham);
  const gorseller = new Map<string, string>();
  const onek = `${kok}public${GORSEL_ONEK}`;
  let toplam = 0;
  for (const yol of yollar) {
    if (!yol.startsWith(onek)) continue;
    const yer = yol.slice(`${kok}public`.length);
    if (!gerekli.has(yer)) continue;
    const dosya = zip.file(yol)!;
    toplam += acikBoyut(dosya) ?? 0;
    if (toplam > ZIP_SINIRI.acik) throw new GeriYuklemeHatasi("importTooLarge");
    gorseller.set(yer, await dosya.async("base64"));
  }
  /*
    Kendi blokları indirilen projede site.json'da DEĞİL, kendi dosyalarında
    (blocks/Custom/<Ad>.tsx): proje sahibi onları orada düzenliyor olabilir.
    Geri yüklemede dosyalar okunuyor, dosyadaki hali kazanıyor.
  */
  const ozelDosyalar = [];
  for (const yol of yollar) {
    if (!yol.startsWith(`${kok}blocks/Custom/`) || !yol.endsWith(".tsx")) continue;
    ozelDosyalar.push({ yol: yol.slice(kok.length), metin: await zip.file(yol)!.async("string") });
  }
  const custom = dosyalardanOzelBloklar(ozelDosyalar);
  if (custom.length && ham && typeof ham === "object") {
    (ham as { custom?: unknown }).custom = custom;
  }
  return { ham, gorseller };
}

export type DosyadanSite = GeriYuklemeSonucu & {
  /** Dosya bir zip miydi (görseller geri gömülebildi mi)? */
  zip: boolean;
  /** Aynı kimlikte kayıt vardı, site kopya olarak açıldı. */
  kopya: boolean;
  /** Şemadan geçmeyen dosyada yapılan onarımlar; sağlam dosyada boş. */
  onarimlar: Onarim[];
};

export async function dosyadanSite(file: File): Promise<DosyadanSite> {
  const zip = await zipMi(file);
  const { ham, gorseller } = zip
    ? await zipten(file)
    : { ham: jsonCoz(await file.text()), gorseller: new Map<string, string>() };

  const { site: dogrulanmis, onarimlar } = siteyiDogrulaVeOnar(ham, Object.keys(blocks));
  const sonuc = gorselleriGom(dogrulanmis, gorseller);
  const site = kimlikVer(
    sonuc.site,
    listSites().map((s) => s.id),
    yeniKimlik,
  );
  return { ...sonuc, site, zip, kopya: site.id !== sonuc.site.id, onarimlar };
}
