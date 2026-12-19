import { type Config, type Overrides, createUsePuck, useGetPuck } from "@puckeditor/core";
import { useState } from "react";
import { KUCUK_RESIMLER } from "@/generated/kucuk-resimler.mjs";
import { istemciBetikli } from "./istemci-betik";
import { BlokSinir } from "@/lib/blok-sinir";
import type { DerlenmisBlok } from "@/lib/ozel-blok";
import { ozelRespKullanimi } from "@/lib/ozel-blok-core.mjs";
import { useOzelCss } from "@/lib/ozel-store";
import { gorunumNitelikleri } from "@/lib/gorunum";
import { useReplayState } from "@/lib/replay-store";
import {
  BLOK_ACIKLAMA,
  ETIKET,
  KATEGORI,
  type Lang,
  ui,
} from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { isLocked, toggleLock, useLockedIds } from "@/lib/lock-store";
import { EmptyState, YalnizOrtakBloklar } from "./EmptyState";
import { VARSAYILAN_TR, varsayilanBirlestir } from "./varsayilan-tr";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { GorunumField } from "./fields/GorunumField";
import { ImageField } from "./fields/ImageField";
import { LinkField } from "./fields/LinkField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";
import { useThemeTokens } from "@/lib/theme-store";
import { ORTAK_TIPLER } from "@/lib/pages-core.mjs";
import { tokensToCss } from "@/lib/tokens";
import { aboutConfig } from "./about.config";
import { announcementConfig } from "./announcement.config";
import { beforeAfterConfig } from "./before-after.config";
import { articleConfig, blogListConfig, postHeaderConfig } from "./blog.config";
import { bookingConfig } from "./booking.config";
import { carouselConfig } from "./carousel.config";
import { comparisonConfig } from "./comparison.config";
import { contactConfig } from "./contact.config";
import { countdownConfig } from "./countdown.config";
import { ctaConfig } from "./cta.config";
import { faqConfig } from "./faq.config";
import { featuresConfig } from "./features.config";
import { footerConfig } from "./footer.config";
import { galleryConfig } from "./gallery.config";
import { headerCenteredConfig } from "./header-centered.config";
import { headerSplitConfig } from "./header-split.config";
import { headerMinimalConfig } from "./header.config";
import { heroFullConfig } from "./hero-full.config";
import { heroTextConfig } from "./hero-text.config";
import { heroSplitConfig } from "./hero.config";
import { languageSwitchConfig } from "./language-switch.config";
import { locationConfig } from "./location.config";
import { logoStripConfig } from "./logo-strip.config";
import { newsletterConfig } from "./newsletter.config";
import { priceListConfig } from "./price-list.config";
import { pricingConfig } from "./pricing.config";
import { servicesConfig } from "./services.config";
import { statsConfig } from "./stats.config";
import { stepsConfig } from "./steps.config";
import { teamConfig } from "./team.config";
import { testimonialsConfig } from "./testimonials.config";
import { videoConfig } from "./video.config";
import { whatsappConfig } from "./whatsapp.config";

/** Seçicili usePuck: seçicisiz kullanım her değişiklikte yeniden çiziyor (Puck uyarıyor). */
const usePuck = createUsePuck();

/**
 * Tuvalde animasyonlar kapalı.
 *
 * Puck tuvali iframe içinde ve iframe'in kendisi KAYDIRILMIYOR — dışardaki
 * kapsayıcı kayıyor. Dolayısıyla iframe'in ilk ekranının altında kalan bir
 * bloğun IntersectionObserver'ı hiç tetiklenmiyor ve blok sonsuza kadar
 * opacity:0 kalıyor. Her blok içeriğini <Reveal> ile sardığı için (kural 4)
 * bu, editörü kullanılamaz hale getiriyordu.
 *
 * Bloklar Puck'ı bilemeyeceği için (kural 1) çözüm tuvalde: burada
 * animasyonu görsel olarak devre dışı bırakıyoruz. Gerçek animasyon
 * /preview'de görünür. Faz 5'te "animasyonu oynat" düğmesi eklenebilir.
 */
const CANVAS_CSS = `
[data-anim] {
  opacity: 1 !important;
  transform: none !important;
  filter: none !important;
  transition: none !important;
}
`;

/**
 * Oynatma sırasında kullanılan CSS.
 *
 * Geçiş kuralını burada tekrar tanımlıyoruz çünkü globals.css'teki kural
 * `.js` sınıfına bağlı ve iframe'in kendi <html>'inde o sınıf yok.
 */
const REPLAY_TRANSITION_CSS = `
[data-anim] {
  transition-property: opacity, transform, filter;
  transition-duration: var(--d, 500ms);
  transition-delay: var(--delay, 0ms);
  transition-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
}
[data-split] { display: inline-block; }
`;

/** Geçişsiz gizleme — oynatmanın başlangıç karesi. */
const REPLAY_ARM_CSS = `
[data-anim] { transition: none !important; }
[data-anim="fade"] { opacity: 0 !important; }
[data-anim="slide-up"] { opacity: 0 !important; transform: translateY(24px) !important; }
[data-anim="slide-left"] { opacity: 0 !important; transform: translateX(24px) !important; }
[data-anim="scale"] { opacity: 0 !important; transform: scale(0.96) !important; }
[data-anim="blur"] { opacity: 0 !important; filter: blur(8px) !important; }
`;

function canvasAnimationCss(replay: "off" | "arm" | "run"): string {
  if (replay === "arm") return `${REPLAY_TRANSITION_CSS}\n${REPLAY_ARM_CSS}`;
  if (replay === "run") return REPLAY_TRANSITION_CSS;
  return CANVAS_CSS;
}

/**
 * Tuvalin kökü. Token'ları iframe'in kendi belgesine <style> olarak basar —
 * CSS değişkenleri belge sınırını geçmediği için host'a basmak yetmezdi.
 */
function CanvasRoot({ children }: { children?: React.ReactNode }) {
  const tokens = useThemeTokens();
  const replay = useReplayState();
  const ozelCss = useOzelCss();
  const animCss = `${canvasAnimationCss(replay)}${ozelCss ? `\n${ozelCss}` : ""}`;
  // Boş sayfa yönlendirmesi TUVALİN İÇİNDE duruyor. Editör kabuğunun
  // içinde kardeş eleman olarak durduğunda kendi yüksekliğini (60vh)
  // araç çubuğundan ve çekmeceden çalıyordu: sayfa boşken editörün alt
  // yarısı ekran dışına taşıyordu.
  const bos = usePuck((s) => (s.appState.data.content?.length ?? 0) === 0);
  // Yeni sayfada ortak menü ve alt bilgi kendiliğinden geliyor: sayfa
  // "boş" sayılmıyordu ve kullanıcı ne yapacağını göremiyordu.
  const yalnizOrtak = usePuck((s) => {
    const icerik = s.appState.data.content ?? [];
    return icerik.length > 0 && icerik.every((n) => (ORTAK_TIPLER as readonly string[]).includes(n.type));
  });

  return (
    <div className="min-h-screen bg-[var(--c-bg)]">
      <style
        dangerouslySetInnerHTML={{
          __html: tokens ? `${tokensToCss(tokens)}\n${animCss}` : animCss,
        }}
      />
      {bos ? <EmptyState /> : null}
      {children}
      {yalnizOrtak ? <YalnizOrtakBloklar /> : null}
    </div>
  );
}

/**
 * Çekmece etiketleri kısa: kategori başlığı zaten "Başlık"/"Hero" diyor,
 * isme tekrar koymak satırı taşırıp adı kesiyordu (15 bloğun 7'sinde).
 * Uzun tanım tooltip'e taşındı — bilgi kayboldu değil, yer değiştirdi.
 * Metinler lib/i18n.ts · BLOK_ACIKLAMA.
 */

/** Puck'ın kök bölgesi — insert action bunu istiyor. */
const KOK_BOLGE = "root:default-zone";

/**
 * Çekmecedeki bloğa TIKLAYINCA sayfanın sonuna eklenir.
 *
 * Puck varsayılan olarak yalnızca sürüklemeyi destekliyor; tıklamak hiçbir
 * şey yapmıyor ve geri bildirim de vermiyordu. İlk kullanıcının ilk refleksi
 * tıklamak olduğu için sürükleme tek yol olarak kalmamalı.
 */
function TiklanabilirCekmeceOgesi({
  children,
  name,
}: {
  children: React.ReactNode;
  name: string;
}) {
  // Durumu yalnızca tıklanınca oku: her değişiklikte bütün çekmece
  // öğelerinin yeniden çizilmesine gerek yok.
  const getPuck = useGetPuck();
  const lang = useLang();
  // Küçük resmi üretilmemiş blok (`npm run thumbs` çalıştırılmamış) için
  // resim hiç istenmiyor: liste derlemede public/thumbs/'tan okunuyor
  // (scripts/bundle.mjs). Yükleme yine de hata verirse aynı yer tutucu.
  const [kucukResimVar, setKucukResimVar] = useState(() => KUCUK_RESIMLER.includes(name));

  const ekle = () => {
    const { dispatch, appState } = getPuck();
    const icerik = appState.data.content;
    /*
      Sayfa alt bilgiyle bitiyorsa yeni blok onun ÜSTÜNE giriyor. Eskiden
      sona ekleniyordu: alt bilginin altında kalan blok ancak sürüklenerek
      yerine taşınabiliyordu. Alt bilginin kendisi ve ondan sonra gelmesi
      gereken bloklar (WhatsApp düğmesi) yine sona.
    */
    let sira = icerik.length;
    const sonAltBilgi = icerik.map((n) => n.type).lastIndexOf("Footer");
    if (name !== "Footer" && name !== "WhatsApp" && sonAltBilgi >= 0) {
      const sonrasi = icerik.slice(sonAltBilgi + 1);
      if (sonrasi.every((n) => n.type === "WhatsApp")) sira = sonAltBilgi;
    }
    dispatch({
      type: "insert",
      componentType: name,
      destinationIndex: sira,
      destinationZone: KOK_BOLGE,
    });
  };

  // Yalnızca fareyle eklenebiliyordu; klavyeyle de odaklanıp Enter ya da
  // Boşluk ile eklenebiliyor.
  return (
    <div
      className="flex items-center gap-2"
      role="button"
      tabIndex={0}
      onClick={ekle}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        ekle();
      }}
      title={`${BLOK_ACIKLAMA[name]?.[lang] ?? ""}\n\n${ui(lang, "drawerHint")}`.trim()}
    >
      {kucukResimVar ? (
        <img
          src={`/thumbs/${name}.webp`}
          alt=""
          width={64}
          height={40}
          loading="lazy"
          onError={() => setKucukResimVar(false)}
          className="h-10 w-16 shrink-0 rounded border border-[#e4e8ec] bg-white object-cover"
        />
      ) : (
        // Aynı boyda boş kutu: resmi olan ve olmayan bloklar hizada kalsın.
        <span
          aria-hidden="true"
          data-kucuk-resim-yok=""
          className="flex h-10 w-16 shrink-0 items-center justify-center rounded border border-dashed border-[#d0d7de] bg-[#f6f8fa] text-[11px] font-semibold text-[#8b949e]"
        >
          {name.replace(/[^A-Z]/g, "").slice(0, 2) || name.slice(0, 2)}
        </span>
      )}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/**
 * Sağ panel: hiçbir blok seçili değilken Puck kendi kök alanlarını gösteriyor.
 * Kök alanı boşalttığımız için (createPuckConfig · root.fields) orada
 * yapacak bir şey yok; boş panel yerine başlığın gerçekten nerede
 * düzenlendiğini söylüyoruz.
 *
 * Daha önce burada "title" adında bir alan duruyordu: yazılan değer
 * adapter'da atılıyordu (puckDataToSite kök props'unu hiç okumuyor), yani
 * kullanıcı sayfa başlığını değiştirdiğini sanıp hiçbir şey değiştirmiyordu.
 */
function SecimYok() {
  const lang = useLang();
  const [once, sonra] = ui(lang, "noSelectionHint", { panel: "\u0000" }).split("\u0000");
  return (
    <div className="p-4 text-[13px] leading-relaxed text-[#5c6672]">
      <p className="font-semibold text-[#181818]">{ui(lang, "noSelectionTitle")}</p>
      <p className="mt-2">{ui(lang, "noSelectionBody")}</p>
      <p className="mt-3 text-[12px] text-[#8b949e]">
        {once}
        <strong className="text-[#5c6672]">{ui(lang, "pageInfo")}</strong>
        {sonra}
      </p>
    </div>
  );
}

/**
 * Seçili bloğun üstündeki kilit düğmesi.
 *
 * Kilitliyken Puck alanları salt okunur gösteriyor; düğme kilidi açan tek
 * yol olduğu için ayarlar panelinin en üstünde duruyor.
 */
function KilitDugmesi() {
  const lang = useLang();
  const selectedItem = usePuck((s) => s.selectedItem);
  const refreshPermissions = usePuck((s) => s.refreshPermissions);
  useLockedIds(); // kilit değişince yeniden çiz
  const id = (selectedItem?.props as { id?: string } | undefined)?.id;
  if (!id) return null;
  const kilitli = isLocked(id);

  return (
    <button
      type="button"
      onClick={() => {
        toggleLock(id);
        // Puck izinleri VERİYE göre önbelleğe alıyor; kilit veriyi
        // değiştirmediği için yeniden hesaplamasını kendimiz istiyoruz.
        refreshPermissions({ item: selectedItem ?? undefined }, true);
      }}
      className={`flex w-full items-center gap-2 border-b border-[#e4e8ec] px-4 py-2 text-left text-[12px] ${
        kilitli ? "bg-[#fdf3e7] text-[#7a4a12]" : "text-[#5c6672] hover:bg-[#f2f4f6]"
      }`}
    >
      <span aria-hidden="true">{kilitli ? "🔒" : "🔓"}</span>
      {ui(lang, kilitli ? "unlockBlock" : "lockBlock")}
    </button>
  );
}

export const puckOverrides: Partial<Overrides> = {
  drawerItem: ({ children, name }) => (
    <TiklanabilirCekmeceOgesi name={name}>{children}</TiklanabilirCekmeceOgesi>
  ),
  fields: ({ children, itemSelector }) =>
    itemSelector ? (
      <>
        <KilitDugmesi />
        {children}
      </>
    ) : (
      <SecimYok />
    ),
};

/**
 * Etiket çevirisi — config AĞACI geziliyor.
 *
 * Her config dosyasını çeviri anahtarlarıyla doldurmak yerine etiketler
 * Türkçe kalıyor ve burada çevriliyor. Tablo tek yerde (lib/i18n.ts ·
 * ETIKET), eksik anahtar sessizce geçmiyor.
 *
 * Aynı gezinti sırasında metin alanlarına contentEditable veriliyor:
 * kullanıcı tuvalde doğrudan yazabilsin. Adres/kaynak alanları hariç —
 * onların değeri sayfada metin olarak görünmüyor.
 */
const DUZ_YAZILMAZ = new Set([
  "href",
  "src",
  "mapEmbedUrl",
  "email",
  "phone",
  "url",
  "formAction",
  "icon",
  "logoHref",
  // Yazı metni ayrıştırılıyor (lib/rich-text.ts); tuvalde yazılabilir
  // öğeye dönüşürse blok metin yerine bir React elemanı alır.
  "body",
  // Blok bunları metin olarak işliyor: numara wa.me adresine, tarih ve saat
  // geri sayımın hedefine, alan adı ve etiket form özniteliğine dönüşüyor.
  // React elemanı gelirse düğme, sayaç ya da form hiç çıkmıyordu.
  "number",
  "prefill",
  "fieldName",
  "emailLabel",
  "date",
  "time",
  // Önce-sonra etiketleri boşken sitenin dilinde "Önce"/"Sonra"ya düşüyor;
  // tuvalde yazılabilir öğe hiç boş sayılmadığı için o yedek kayboluyordu.
  "beforeLabel",
  "afterLabel",
]);

/** Her dilde aynı yazılan etiketler: saat dilimi ("UTC+03:00"), sayı, kısaltma. */
const EVRENSEL = /^(UTC[+-]\d{2}:\d{2}|[\d\s.,:%+\-–/]+)$/;
/** Uyarı her eksik etiket için bir kez: config her dil değişiminde yeniden kuruluyor. */
const uyarilanlar = new Set<string>();

function cevir(etiket: string, lang: Lang): string {
  if (lang === "tr") return etiket;
  const karsilik = ETIKET[etiket];
  if (karsilik === undefined) {
    // Saat dilimi seçenekleri her config kurulumunda 22 uyarı basıyordu
    // (bir turda 616): çevrilecek bir şeyleri yok.
    if (EVRENSEL.test(etiket)) return etiket;
    if (process.env.NODE_ENV !== "production" && !uyarilanlar.has(etiket)) {
      uyarilanlar.add(etiket);
      console.warn(`[i18n] İngilizce karşılığı yok: "${etiket}" (lib/i18n.ts · ETIKET)`);
    }
    return etiket;
  }
  return karsilik;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function alaniCevir(anahtar: string, alan: any, lang: Lang, ustDuzey: boolean): any {
  if (!alan || typeof alan !== "object") return alan;
  const kopya: Record<string, unknown> = { ...alan };

  if (typeof kopya.label === "string") kopya.label = cevir(kopya.label, lang);

  if (anahtar === "href" && kopya.type === "text") {
    // Serbest metin yerine sayfadaki çapaları öneren alan.
    kopya.type = "custom";
    kopya.render = LinkField;
    delete kopya.placeholder;
  } else if (
    ustDuzey &&
    (kopya.type === "text" || kopya.type === "textarea") &&
    !DUZ_YAZILMAZ.has(anahtar)
  ) {
    kopya.contentEditable = true;
  }

  if (Array.isArray(kopya.options)) {
    kopya.options = kopya.options.map((o: { label?: string; value: unknown }) =>
      typeof o?.label === "string" ? { ...o, label: cevir(o.label, lang) } : o,
    );
  }
  /*
    Dizi öğesinin özeti boşken gösterilen yedek ad ("Soru", "Kişi") de
    çevriliyor; İngilizce arayüzde Türkçe kalıyordu. Yedek, özeti boş bir
    öğeyle çağırarak bulunuyor: kullanıcının yazdığı metin çevrilmiyor.
  */
  if (typeof kopya.getItemSummary === "function") {
    const ozet = kopya.getItemSummary as (oge: unknown, i?: number) => unknown;
    const yedek = ozet({}, 0);
    if (typeof yedek === "string" && yedek) {
      const ceviri = cevir(yedek, lang);
      kopya.getItemSummary = (oge: unknown, i?: number) => {
        const s = ozet(oge, i);
        return s === yedek ? ceviri : s;
      };
    }
  }

  for (const ic of ["objectFields", "arrayFields"] as const) {
    const grup = kopya[ic] as Record<string, unknown> | undefined;
    if (grup) {
      kopya[ic] = Object.fromEntries(
        Object.entries(grup).map(([k, v]) => [k, alaniCevir(k, v, lang, false)]),
      );
    }
  }
  return kopya;
}

/**
 * Görünüm ayarının sarıcısı — lib/render.tsx ile aynı: ayar yoksa blok
 * sarılmıyor. Tuval ile indirilen site aynı DOM'u görsün.
 */
function GorunumSarici({ gorunum, children }: { gorunum: unknown; children: React.ReactNode }) {
  const g = gorunumNitelikleri(gorunum as Parameters<typeof gorunumNitelikleri>[0]);
  return g ? <div {...g}>{children}</div> : <>{children}</>;
}

/** Görünüm grubu olmayan bloklar: köşeye yapışan düğme. */
const GORUNUMSUZ = new Set(["WhatsApp"]);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function blogunuCevir(cfg: any, lang: Lang, siteDili: string, ad: string): any {
  const label = typeof cfg.label === "string" ? cevir(cfg.label, lang) : cfg.label;
  const betikli = istemciBetikli(ad);
  // Bloğun çizimi ayrı bir bileşen: hatası sınırın İÇİNDE atılsın diye.
  const Ciz = (props: Record<string, unknown>) => cfg.render(props);
  const turkce = siteDili.toLowerCase().startsWith("tr") ? VARSAYILAN_TR[ad] : undefined;
  const sonuc = {
    ...cfg,
    /**
     * Tuval de bir renderer: lib/render.tsx bloklara site dilini geçiyor,
     * burada Puck geçiyor. İkisi de geçmezse blok sabit metinleri
     * varsayılana (İngilizce) düşer ve tuval çıktıdan farklı görünür.
     * `lang` yayılımdan SONRA — blok verisi sitenin dilini ezmesin.
     */
    render: (props: Record<string, unknown>) => (
      <BlokSinir ad={String(label ?? "")} lang={lang}>
        {/* Betikli bloklar betiklerini tuvalde basmıyor: istemcide çizilen
            betik çalışmıyor, React yalnızca uyarı veriyordu. */}
        <GorunumSarici gorunum={props.gorunum}>
          <Ciz {...props} lang={siteDili} {...(betikli ? { istemciCizimi: true } : {})} />
        </GorunumSarici>
      </BlokSinir>
    ),
    /**
     * Kilitli blok sürüklenemez, silinemez, çoğaltılamaz ve alanları
     * salt okunur olur. Durum lib/lock-store'dan geliyor — Puck bu
     * fonksiyonu config içinden çağırdığı için React durumuna erişemez.
     */
    resolvePermissions: (data: { props?: { id?: string } }) =>
      data?.props?.id && isLocked(data.props.id)
        ? { drag: false, delete: false, duplicate: false, edit: false }
        : {},
    label,
    fields: {
      ...Object.fromEntries(
        Object.entries(cfg.fields ?? {}).map(([k, v]) => [k, alaniCevir(k, v, lang, true)]),
      ),
      ...(GORUNUMSUZ.has(ad) ? {} : { gorunum: { type: "custom", label: cevir("Görünüm", lang), render: GorunumField } }),
    },
  };
  /*
    Varsayılanlar her okunuşta yeniden hesaplanıyor (alıcı): geri sayımın
    tarihi bloğun EKLENDİĞİ güne göre. Türkçe sitede metinler
    puck/varsayilan-tr.ts'ten.
  */
  if (cfg.defaultProps !== undefined || turkce) {
    Object.defineProperty(sonuc, "defaultProps", {
      enumerable: true,
      configurable: true,
      get: () => varsayilanBirlestir(cfg.defaultProps ?? {}, turkce),
    });
  }
  return sonuc;
}

/**
 * Tüm blok tanımlarını birleştirir. Token almıyor: tema lib/theme-store'dan
 * canlı okunuyor. Dil ALIYOR çünkü etiketler config ağacına gömülü — dil
 * değişince config yeniden kurulmalı.
 *
 * siteDili AYRI bir eksen: arayüz İngilizceyken Türkçe bir site
 * kurulabiliyor. Blokların sabit metinleri (lib/block-text.ts) sitenin
 * diline bakar, arayüzünkine değil.
 *
 * Bu dosya (ve tüm puck/ klasörü) app/edit dışından import EDİLMEZ ve
 * ZIP'E GİTMEZ.
 */
export function createPuckConfig(
  lang: Lang = "en",
  siteDili = "en",
  ozel: { derlenen: DerlenmisBlok[]; hatali: string[]; askida?: string[] } = { derlenen: [], hatali: [] },
): Config {
  const ham = {
    Announcement: announcementConfig,
    HeaderMinimal: headerMinimalConfig,
    HeaderCentered: headerCenteredConfig,
    HeaderSplit: headerSplitConfig,
    LanguageSwitch: languageSwitchConfig,
    HeroSplit: heroSplitConfig,
    HeroFull: heroFullConfig,
    HeroText: heroTextConfig,
    About: aboutConfig,
    Services: servicesConfig,
    Features: featuresConfig,
    Steps: stepsConfig,
    Gallery: galleryConfig,
    Video: videoConfig,
    Stats: statsConfig,
    LogoStrip: logoStripConfig,
    Team: teamConfig,
    Pricing: pricingConfig,
    Comparison: comparisonConfig,
    PriceList: priceListConfig,
    Testimonials: testimonialsConfig,
    FAQ: faqConfig,
    Carousel: carouselConfig,
    BeforeAfter: beforeAfterConfig,
    Countdown: countdownConfig,
    BlogList: blogListConfig,
    PostHeader: postHeaderConfig,
    Article: articleConfig,
    CTA: ctaConfig,
    Booking: bookingConfig,
    Newsletter: newsletterConfig,
    Contact: contactConfig,
    Location: locationConfig,
    WhatsApp: whatsappConfig,
    Footer: footerConfig,
  };

  const k = (id: keyof typeof KATEGORI) => KATEGORI[id][lang];

  return {
    components: {
      ...Object.fromEntries(
        Object.entries(ham).map(([ad, cfg]) => [ad, blogunuCevir(cfg, lang, siteDili, ad)]),
      ),
      ...Object.fromEntries(ozel.derlenen.map((b) => [b.ad, ozelBlokConfig(b, lang, siteDili)])),
      ...Object.fromEntries(ozel.hatali.map((ad) => [ad, bozukBlokConfig(ad, lang)])),
      ...Object.fromEntries((ozel.askida ?? []).map((ad) => [ad, bozukBlokConfig(ad, lang, "customSuspendedCanvas")])),
    } as Config["components"],
    categories: {
      header: {
        title: k("header"),
        components: ["Announcement", "HeaderMinimal", "HeaderCentered", "HeaderSplit", "LanguageSwitch"],
      },
      hero: { title: k("hero"), components: ["HeroSplit", "HeroFull", "HeroText"] },
      icerik: {
        title: k("icerik"),
        components: [
          "About",
          "Services",
          "Features",
          "Steps",
          "Gallery",
          "Carousel",
          "BeforeAfter",
          "Video",
          "Stats",
          "LogoStrip",
          "Team",
          "Pricing",
          "Comparison",
          "PriceList",
          "Testimonials",
          "FAQ",
          "Countdown",
          "CTA",
        ],
      },
      blog: { title: k("blog"), components: ["BlogList", "PostHeader", "Article"] },
      iletisim: { title: k("iletisim"), components: ["Contact", "Location", "Booking", "Newsletter", "WhatsApp"] },
      footer: { title: k("footer"), components: ["Footer"] },
      // Derlenemeyen kendi blokları çekmecede YOK (eklenemezler); sayfada
      // duranlar ise bozukBlokConfig ile yerinde kalıyor.
      ozel: {
        title: k("ozel"),
        components: ozel.derlenen.map((b) => b.ad),
        visible: ozel.derlenen.length > 0,
      },
      other: { visible: false },
    },
    // Kök alan YOK: sayfa başlığı Site.meta'da duruyor ve
    // "Sayfa bilgileri" panelinden düzenleniyor.
    root: { render: CanvasRoot, fields: {} },
  };
}

/**
 * Kendi blokların — kullanıcının yazdığı React bileşenleri (lib/ozel-blok.ts
 * derliyor). Etiketleri kullanıcının kendi metni, çevrilmiyor.
 *
 * Kiln'in iki alan türü burada gerçek alanlara dönüşüyor: "image" görsel
 * kutusu (değeri { src, alt }), "link" bağlantı alanı (değeri adres dizesi).
 * Kural 4 gereği her bloğun animasyon alanı var; resp(prop, "önek") ile
 * kullanılan ama alan olarak yazılmamış prop'lar boşluk alanı alıyor.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function ozelAlan(anahtar: string, alan: any): any {
  const label = typeof alan.label === "string" && alan.label ? alan.label : anahtar;
  if (alan.type === "image") return { type: "custom", label, render: ImageField };
  if (alan.type === "link") return { type: "custom", label, render: LinkField };
  const kopya = { ...alan, label };
  if (alan.type === "array") kopya.arrayFields = ozelAlanlar(alan.arrayFields);
  if (alan.type === "object") kopya.objectFields = ozelAlanlar(alan.objectFields);
  return kopya;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function ozelAlanlar(alanlar: Record<string, any>): Record<string, any> {
  return Object.fromEntries(Object.entries(alanlar ?? {}).map(([k, v]) => [k, ozelAlan(k, v)]));
}

function ozelBlokConfig(b: DerlenmisBlok, lang: Lang, siteDili: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fields: Record<string, any> = ozelAlanlar(b.fields);
  for (const [prop] of ozelRespKullanimi(b.kaynak).kullanim) {
    fields[prop] ??= { type: "custom", label: cevir("İç boşluk", lang), render: ResponsiveNumberField };
  }
  fields.animation ??= { type: "custom", label: cevir("Animasyon", lang), render: AnimationField };
  fields.gorunum ??= { type: "custom", label: cevir("Görünüm", lang), render: GorunumField };
  const Bilesen = b.Bilesen;
  return {
    label: b.label,
    fields,
    defaultProps: { animation: DEFAULT_ANIMATION, ...b.defaultProps },
    render: (props: Record<string, unknown>) => (
      <BlokSinir ad={b.ad} lang={lang}>
        <GorunumSarici gorunum={props.gorunum}>
          <Bilesen {...props} lang={siteDili} />
        </GorunumSarici>
      </BlokSinir>
    ),
    resolvePermissions: (data: { props?: { id?: string } }) =>
      data?.props?.id && isLocked(data.props.id)
        ? { drag: false, delete: false, duplicate: false, edit: false }
        : {},
  };
}

/**
 * Derlenemeyen ya da güvenli açılışta bekletilen kendi bloğu. Sayfadaki
 * verisi silinmesin diye tipi Puck'ta kayıtlı kalıyor; tuvalde yerine bir
 * açıklama çıkıyor.
 */
function bozukBlokConfig(
  ad: string,
  lang: Lang,
  ileti: "customBrokenCanvas" | "customSuspendedCanvas" = "customBrokenCanvas",
) {
  return {
    label: ad,
    fields: {},
    render: () => (
      <div className="border-2 border-dashed border-[#d97706] bg-[#fdf3e7] p-4 text-[13px] text-[#7a4a12]">
        {ui(lang, ileti, { name: ad })}
      </div>
    ),
  };
}
