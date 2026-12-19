import { useEffect, useMemo, useState } from "react";
import { formTarget } from "@/blocks/Contact/Contact";
import { countdownTarget } from "@/blocks/Countdown/Countdown";
import { whatsappUrl } from "@/blocks/WhatsApp/WhatsApp";
import { pagePath } from "@/lib/pages";
import type { Site } from "@/lib/types";

/** Eksik blok uyarısının nedeni; sayfa dile göre metne çeviriyor. */
export type IncompleteReason = "newsletter" | "whatsapp" | "countdown";

/**
 * Tuval uyarıları: birden çok h1, ölü bağlantılar, gidecek yeri olmayan
 * iletişim formları ve ayarı eksik bloklar. Hepsinde desen aynı —
 * engellemiyoruz, söylüyoruz.
 */
export function useCanvasWarnings(
  site: Site | null,
  activeSlug: string,
  /**
   * Bağlantı bloğun dokunulmamış varsayılanı mı. Öyleyse ölü sayılmıyor:
   * yeni eklenen başlık "#iletisim"e gidiyor ama sayfada henüz İletişim
   * bloğu yok. Kullanıcı daha hiçbir şeyi değiştirmeden "3 bağlantı
   * hiçbir yere gitmiyor" diye uyarı çıkıyor, ilk izlenim "bir şeyi
   * bozdum" oluyordu. Kullanıcı bağlantıyı değiştirince denetim başlıyor.
   */
  isDefaultLink?: (type: string, label: string, href: string) => boolean,
) {
  // Birden fazla h1 SEO'yu bozar; engellemiyoruz, uyarıyoruz (Kk4).
  const [h1Count, setH1Count] = useState(1);
  /*
    Kapatma, uyarının KAPATILDIĞI ANDAKİ içeriğini hatırlıyor: aynı uyarı
    gizli kalıyor, değişince (yeni bir h1, yeni bir ölü bağlantı) geri
    geliyor. Önceden h1 uyarısı bir sonraki sayımda (1-2 sn) geri geliyordu;
    ölü bağlantı ve form uyarıları ise bir kez kapatılınca oturum boyunca
    hiç çıkmıyordu, yeni sorunlar da sessiz kalıyordu.
  */
  const [dismissedH1, setDismissedH1] = useState(0);
  const [dismissedDead, setDismissedDead] = useState<string | null>(null);
  const [dismissedForm, setDismissedForm] = useState<string | null>(null);
  const [dismissedIncomplete, setDismissedIncomplete] = useState<string | null>(null);

  // Tuvaldeki h1 sayısını izle. Veriden türetmek yerine DOM'dan sayıyoruz;
  // böylece ileride h1 basan yeni bir blok eklenince liste güncellemeye
  // gerek kalmıyor.
  useEffect(() => {
    const say = () => {
      const doc = document.querySelector("iframe")?.contentDocument;
      if (doc) setH1Count(doc.querySelectorAll("h1").length);
    };
    const t = setInterval(say, 1200);
    return () => clearInterval(t);
  }, []);

  // Sorun giderilince kapatma unutuluyor: sonra yeniden çıkarsa uyarı görünür.
  useEffect(() => {
    if (h1Count <= 1) setDismissedH1(0);
  }, [h1Count]);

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
  const deadLinks = useMemo(() => {
    if (!site) return [];
    const page = site.pages.find((p) => p.slug === activeSlug);
    if (!page) return [];
    /** Her sayfanın bölüm kimlikleri, yoluna göre ("/", "/hakkimizda"). */
    const pageAnchors = new Map(
      site.pages.map((p) => [
        pagePath(p.slug),
        new Set(
          p.nodes.flatMap((n) => {
            const a = (n.props as { anchorId?: unknown }).anchorId;
            return [`kiln-header-${n.id}`, ...(typeof a === "string" && a ? [a] : [])];
          }),
        ),
      ]),
    );
    const anchors = pageAnchors.get(pagePath(activeSlug)) ?? new Set<string>();
    /**
     * Etiketli bağlantılar (menü, düğme) ve etiketsiz adresler (hizmet
     * kartı, logo). Etiketsizlerde boş adres "bağlantı yok" demek, uyarı
     * değil; yalnızca karşılığı olmayan adres sayılıyor. Uyarıda adlarını
     * kartın başlığı ya da görselin alt metni veriyor.
     */
    const links: { label: string; href: string; labeled: boolean; type: string }[] = [];
    const walk = (v: unknown, block: string) => {
      if (Array.isArray(v)) return v.forEach((d) => walk(d, block));
      if (!v || typeof v !== "object") return;
      const o = v as Record<string, unknown>;
      if (typeof o.href === "string") {
        const labeled = typeof o.label === "string";
        const image = o.image as { alt?: unknown } | undefined;
        const name = [o.label, o.title, o.name, image?.alt].find(
          (a): a is string => typeof a === "string" && a.trim() !== "",
        );
        links.push({ label: labeled ? (o.label as string) : (name ?? block), href: o.href, labeled, type: block });
      }
      Object.values(o).forEach((d) => walk(d, block));
    };
    for (const n of page.nodes) walk(n.props, n.type);
    /** "/surec#sss" → sayfa var mı, bölüm orada mı. Dosyalar (/belge.pdf) sayılmıyor. */
    const isDeadPageLink = (href: string) => {
      if (!href.startsWith("/") || href.startsWith("//")) return false;
      const [rawPath, anchor] = href.split("#");
      const path = rawPath.split("?")[0].replace(/(.)\/$/, "$1");
      const target = pageAnchors.get(path);
      if (!target) return !/\.[a-z0-9]{2,5}$/i.test(path);
      return Boolean(anchor) && !target.has(anchor);
    };
    const isUnresolved = (href: string) =>
      (href.startsWith("#") && !anchors.has(href.slice(1))) || isDeadPageLink(href);
    return links
      .filter((l) => !isDefaultLink?.(l.type, l.label, l.href))
      .filter((l) =>
        l.labeled
          ? l.label.trim() && (!l.href.trim() || isUnresolved(l.href))
          : l.href.trim() && isUnresolved(l.href),
      )
      .map(({ label, href }) => ({ label, href }));
  }, [site, activeSlug, isDefaultLink]);

  /**
   * Gideceği yer olmayan iletişim formları. Böyle bir blok formu hiç
   * basmıyor; kullanıcı formun neden kaybolduğunu buradan öğreniyor.
   * Etiket olarak bölüm başlığı, o da yoksa blok kimliği.
   */
  const emptyForms = useMemo(() => {
    const page = site?.pages.find((p) => p.slug === activeSlug);
    if (!page) return [];
    return page.nodes
      .filter((n) => n.type === "Contact" && !formTarget(n.props as Parameters<typeof formTarget>[0]))
      .map((n) => {
        const title = (n.props as { title?: unknown }).title;
        return typeof title === "string" && title.trim() ? title.trim() : n.id;
      });
  }, [site, activeSlug]);

  /**
   * Eksik ayarı yüzünden sitede bir kısmı görünmeyen bloklar: form adresi
   * olmayan bülten kaydı (form basılmıyor), ülke kodu olmayan WhatsApp
   * numarası (düğme basılmıyor), takvimde olmayan geri sayım tarihi (sayaç
   * basılmıyor). Bloklar aynı işlevlerle karar veriyor; uyarı ile sitedeki
   * sonuç ayrışamıyor. Neden, dile göre sayfada yazılıyor.
   */
  const incompleteBlocks = useMemo(() => {
    const page = site?.pages.find((p) => p.slug === activeSlug);
    if (!page) return [];
    const result: { name: string; reason: IncompleteReason }[] = [];
    for (const n of page.nodes) {
      const p = n.props as Record<string, unknown>;
      const str = (v: unknown) => (typeof v === "string" ? v : "");
      let reason: IncompleteReason | null = null;
      if (n.type === "Newsletter" && !str(p.formAction).trim()) reason = "newsletter";
      else if (n.type === "WhatsApp" && !whatsappUrl(str(p.number), str(p.prefill))) reason = "whatsapp";
      else if (n.type === "Countdown" && countdownTarget(str(p.date), str(p.time), str(p.offset)) === null)
        reason = "countdown";
      if (!reason) continue;
      const title = str(p.title).trim();
      result.push({ name: title || n.id, reason });
    }
    return result;
  }, [site, activeSlug]);

  const deadLinksKey = JSON.stringify(deadLinks);
  const incompleteSignature = JSON.stringify(incompleteBlocks);
  const formSignature = JSON.stringify(emptyForms);
  // Kapatılandan fazla h1 varsa uyarı yeniden çıkıyor.
  const h1Dismissed = h1Count <= dismissedH1;

  return {
    h1Count: h1Dismissed ? 1 : h1Count,
    dismissH1: () => setDismissedH1(h1Count),
    deadLinks: dismissedDead === deadLinksKey ? [] : deadLinks,
    dismissDead: () => setDismissedDead(deadLinksKey),
    emptyForms: dismissedForm === formSignature ? [] : emptyForms,
    dismissForm: () => setDismissedForm(formSignature),
    incompleteBlocks: dismissedIncomplete === incompleteSignature ? [] : incompleteBlocks,
    dismissIncomplete: () => setDismissedIncomplete(incompleteSignature),
  };
}
