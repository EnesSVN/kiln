import { useEffect, useMemo, useState } from "react";
import { formHedefi } from "@/blocks/Contact/Contact";
import { geriSayimHedefi } from "@/blocks/Countdown/Countdown";
import { whatsappAdresi } from "@/blocks/WhatsApp/WhatsApp";
import { sayfaYolu } from "@/lib/pages";
import type { Site } from "@/lib/types";

/** Eksik blok uyarısının nedeni; sayfa dile göre metne çeviriyor. */
export type EksikNeden = "newsletter" | "whatsapp" | "countdown";

/**
 * Tuval uyarıları: birden çok h1, ölü bağlantılar, gidecek yeri olmayan
 * iletişim formları ve ayarı eksik bloklar. Hepsinde desen aynı —
 * engellemiyoruz, söylüyoruz.
 */
export function useCanvasWarnings(
  site: Site | null,
  aktifSlug: string,
  /**
   * Bağlantı bloğun dokunulmamış varsayılanı mı. Öyleyse ölü sayılmıyor:
   * yeni eklenen başlık "#iletisim"e gidiyor ama sayfada henüz İletişim
   * bloğu yok. Kullanıcı daha hiçbir şeyi değiştirmeden "3 bağlantı
   * hiçbir yere gitmiyor" diye uyarı çıkıyor, ilk izlenim "bir şeyi
   * bozdum" oluyordu. Kullanıcı bağlantıyı değiştirince denetim başlıyor.
   */
  varsayilanBaglanti?: (tip: string, label: string, href: string) => boolean,
) {
  // Birden fazla h1 SEO'yu bozar; engellemiyoruz, uyarıyoruz (Kk4).
  const [h1Sayisi, setH1Sayisi] = useState(1);
  /*
    Kapatma, uyarının KAPATILDIĞI ANDAKİ içeriğini hatırlıyor: aynı uyarı
    gizli kalıyor, değişince (yeni bir h1, yeni bir ölü bağlantı) geri
    geliyor. Önceden h1 uyarısı bir sonraki sayımda (1-2 sn) geri geliyordu;
    ölü bağlantı ve form uyarıları ise bir kez kapatılınca oturum boyunca
    hiç çıkmıyordu, yeni sorunlar da sessiz kalıyordu.
  */
  const [kapatilanH1, setKapatilanH1] = useState(0);
  const [kapatilanOlu, setKapatilanOlu] = useState<string | null>(null);
  const [kapatilanForm, setKapatilanForm] = useState<string | null>(null);
  const [kapatilanEksik, setKapatilanEksik] = useState<string | null>(null);

  // Tuvaldeki h1 sayısını izle. Veriden türetmek yerine DOM'dan sayıyoruz;
  // böylece ileride h1 basan yeni bir blok eklenince liste güncellemeye
  // gerek kalmıyor.
  useEffect(() => {
    const say = () => {
      const doc = document.querySelector("iframe")?.contentDocument;
      if (doc) setH1Sayisi(doc.querySelectorAll("h1").length);
    };
    const t = setInterval(say, 1200);
    return () => clearInterval(t);
  }, []);

  // Sorun giderilince kapatma unutuluyor: sonra yeniden çıkarsa uyarı görünür.
  useEffect(() => {
    if (h1Sayisi <= 1) setKapatilanH1(0);
  }, [h1Sayisi]);

  /**
   * Ölü bağlantılar.
   *
   * İki tür var: adresi boş olan (blok artık basmıyor ama kullanıcı
   * çekmecede etiketi görüyor ve çalıştığını sanıyor) ve sayfada karşılığı
   * olmayan bir çapaya işaret eden (#hizmetler yazılmış, o kimlikte bölüm
   * yok). İkincisi sessiz: bağlantı basılıyor, tıklanınca hiçbir şey olmuyor.
   *
   * Çok sayfalı sitede "/hakkimizda" ve "/surec#sss" de denetleniyor:
   * sayfa var mı, varsa o bölüm orada mı. Yalnızca açık sayfanın blokları
   * gösteriliyor; kullanıcı düzeltebileceği yeri görsün.
   */
  const oluBaglantilar = useMemo(() => {
    if (!site) return [];
    const sayfa = site.pages.find((p) => p.slug === aktifSlug);
    if (!sayfa) return [];
    /** Her sayfanın bölüm kimlikleri, yoluna göre ("/", "/hakkimizda"). */
    const sayfaCapalari = new Map(
      site.pages.map((p) => [
        sayfaYolu(p.slug),
        new Set(
          p.nodes.flatMap((n) => {
            const a = (n.props as { anchorId?: unknown }).anchorId;
            return [`kiln-basi-${n.id}`, ...(typeof a === "string" && a ? [a] : [])];
          }),
        ),
      ]),
    );
    const capalar = sayfaCapalari.get(sayfaYolu(aktifSlug)) ?? new Set<string>();
    /**
     * Etiketli bağlantılar (menü, düğme) ve etiketsiz adresler (hizmet
     * kartı, logo). Etiketsizlerde boş adres "bağlantı yok" demek, uyarı
     * değil; yalnızca karşılığı olmayan adres sayılıyor. Uyarıda adlarını
     * kartın başlığı ya da görselin alt metni veriyor.
     */
    const baglantilar: { label: string; href: string; etiketli: boolean; tip: string }[] = [];
    const gez = (v: unknown, blok: string) => {
      if (Array.isArray(v)) return v.forEach((d) => gez(d, blok));
      if (!v || typeof v !== "object") return;
      const o = v as Record<string, unknown>;
      if (typeof o.href === "string") {
        const etiketli = typeof o.label === "string";
        const gorsel = o.image as { alt?: unknown } | undefined;
        const ad = [o.label, o.title, o.name, gorsel?.alt].find(
          (a): a is string => typeof a === "string" && a.trim() !== "",
        );
        baglantilar.push({ label: etiketli ? (o.label as string) : (ad ?? blok), href: o.href, etiketli, tip: blok });
      }
      Object.values(o).forEach((d) => gez(d, blok));
    };
    for (const n of sayfa.nodes) gez(n.props, n.type);
    /** "/surec#sss" → sayfa var mı, bölüm orada mı. Dosyalar (/belge.pdf) sayılmıyor. */
    const sayfaBaglantisiOlu = (href: string) => {
      if (!href.startsWith("/") || href.startsWith("//")) return false;
      const [adres, capa] = href.split("#");
      const yol = adres.split("?")[0].replace(/(.)\/$/, "$1");
      const hedef = sayfaCapalari.get(yol);
      if (!hedef) return !/\.[a-z0-9]{2,5}$/i.test(yol);
      return Boolean(capa) && !hedef.has(capa);
    };
    const karsiliksiz = (href: string) =>
      (href.startsWith("#") && !capalar.has(href.slice(1))) || sayfaBaglantisiOlu(href);
    return baglantilar
      .filter((l) => !varsayilanBaglanti?.(l.tip, l.label, l.href))
      .filter((l) =>
        l.etiketli
          ? l.label.trim() && (!l.href.trim() || karsiliksiz(l.href))
          : l.href.trim() && karsiliksiz(l.href),
      )
      .map(({ label, href }) => ({ label, href }));
  }, [site, aktifSlug, varsayilanBaglanti]);

  /**
   * Gideceği yer olmayan iletişim formları. Böyle bir blok formu hiç
   * basmıyor; kullanıcı formun neden kaybolduğunu buradan öğreniyor.
   * Etiket olarak bölüm başlığı, o da yoksa blok kimliği.
   */
  const bosFormlar = useMemo(() => {
    const sayfa = site?.pages.find((p) => p.slug === aktifSlug);
    if (!sayfa) return [];
    return sayfa.nodes
      .filter((n) => n.type === "Contact" && !formHedefi(n.props as Parameters<typeof formHedefi>[0]))
      .map((n) => {
        const baslik = (n.props as { title?: unknown }).title;
        return typeof baslik === "string" && baslik.trim() ? baslik.trim() : n.id;
      });
  }, [site, aktifSlug]);

  /**
   * Eksik ayarı yüzünden sitede bir kısmı görünmeyen bloklar: form adresi
   * olmayan bülten kaydı (form basılmıyor), ülke kodu olmayan WhatsApp
   * numarası (düğme basılmıyor), takvimde olmayan geri sayım tarihi (sayaç
   * basılmıyor). Bloklar aynı işlevlerle karar veriyor; uyarı ile sitedeki
   * sonuç ayrışamıyor. Neden, dile göre sayfada yazılıyor.
   */
  const eksikBloklar = useMemo(() => {
    const sayfa = site?.pages.find((p) => p.slug === aktifSlug);
    if (!sayfa) return [];
    const sonuc: { ad: string; neden: EksikNeden }[] = [];
    for (const n of sayfa.nodes) {
      const p = n.props as Record<string, unknown>;
      const yazi = (v: unknown) => (typeof v === "string" ? v : "");
      let neden: EksikNeden | null = null;
      if (n.type === "Newsletter" && !yazi(p.formAction).trim()) neden = "newsletter";
      else if (n.type === "WhatsApp" && !whatsappAdresi(yazi(p.number), yazi(p.prefill))) neden = "whatsapp";
      else if (n.type === "Countdown" && geriSayimHedefi(yazi(p.date), yazi(p.time), yazi(p.offset)) === null)
        neden = "countdown";
      if (!neden) continue;
      const baslik = yazi(p.title).trim();
      sonuc.push({ ad: baslik || n.id, neden });
    }
    return sonuc;
  }, [site, aktifSlug]);

  const oluImza = JSON.stringify(oluBaglantilar);
  const eksikImza = JSON.stringify(eksikBloklar);
  const formImza = JSON.stringify(bosFormlar);
  // Kapatılandan fazla h1 varsa uyarı yeniden çıkıyor.
  const h1Gizli = h1Sayisi <= kapatilanH1;

  return {
    h1Sayisi: h1Gizli ? 1 : h1Sayisi,
    kapatH1: () => setKapatilanH1(h1Sayisi),
    oluBaglantilar: kapatilanOlu === oluImza ? [] : oluBaglantilar,
    kapatOlu: () => setKapatilanOlu(oluImza),
    bosFormlar: kapatilanForm === formImza ? [] : bosFormlar,
    kapatForm: () => setKapatilanForm(formImza),
    eksikBloklar: kapatilanEksik === eksikImza ? [] : eksikBloklar,
    kapatEksik: () => setKapatilanEksik(eksikImza),
  };
}
