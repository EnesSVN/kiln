import { useState } from "react";
import { type Lang, ui } from "@/lib/i18n";
import {
  ANA_SAYFA,
  type SayfaDegisikligi,
  type YeniSayfa,
  ayniDildekiler,
  bosSlug,
  ceviriEsi,
  ikinciDil,
  ikinciDildeMi,
  sayfaBasligi,
  sayfaDili,
  sayfaSil,
  sayfaYolu,
  slugSorunu,
} from "@/lib/pages";
import { dilAnaSayfasiMi } from "@/lib/pages-core.mjs";
import { useSayfalar } from "@/lib/pages-store";
import { dilAdi } from "@/blocks/LanguageSwitch/LanguageSwitch";
import type { Page, Site, SiteNode } from "@/lib/types";
import { articleConfig, postHeaderConfig } from "@/puck/blog.config";
import { buttonClass, primaryButtonClass } from "./edit-utils";
import { AsagiOkIkon, AyarlarIkon } from "./ikonlar";
import { yeniKimlik } from "@/lib/kimlik";

/**
 * Sayfalar paneli — ekle, seç, yeniden adlandır, adresini değiştir, sırala, sil.
 *
 * Sayfa işlemleri lib/pages.ts'te; panel yalnızca formları tutuyor ve
 * adresi göndermeden önce denetliyor (slugSorunu). Böylece yanlış adres
 * tuvale hiç ulaşmıyor, kullanıcı sorunu yazarken görüyor.
 *
 * Başlık ve açıklama sınırları şemayla aynı (60 / 160): sınırı aşan kayıt
 * bir sonraki açılışta okunamaz olurdu (MetaPanel'deki dersin aynısı).
 */
const LIMIT = { title: 60, description: 160 };
const MENU_TIPLERI = ["HeaderMinimal", "HeaderCentered", "HeaderSplit"];

const section = "border-b border-[#ececee] px-5 py-5";
const rowLabel = "text-[12px] text-[#18181b]";
const hint = "text-[11px] leading-snug text-[#8b949e]";
const hata = "text-[11px] leading-snug text-[#a12a2a]";
const control =
  "w-full rounded border border-[#e4e4e7] bg-white px-2 py-1.5 text-[13px] text-[#18181b] outline-none focus:border-[#6366f1] focus:ring-2 focus:ring-[#6366f1]/15 disabled:bg-[#f1f3f5] disabled:text-[#71717a]";
const kucukDugme =
  "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#71717a] hover:bg-[#f4f4f5] hover:text-[#18181b] disabled:opacity-30 disabled:hover:bg-transparent aria-expanded:bg-[#eef2ff] aria-expanded:text-[#4338ca]";

type Taslak = {
  title: string;
  slug: string;
  description: string;
  seoTitle: string;
  ogImage: string;
  noindex: boolean;
  /** Blog yazısı mı ve tarihi (YYYY-AA-GG). */
  post: boolean;
  date: string;
};

/** Bugünün tarihi, kullanıcının saatine göre: 2026-03-14. */
function bugun(): string {
  const d = new Date();
  const iki = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}`;
}

const TARIH = /^\d{4}-\d{2}-\d{2}$/;

/** "tr-TR" -> "tr". */
const taban = (kod: string) => kod.toLowerCase().split("-")[0];

const BOS_TASLAK: Taslak = {
  title: "",
  slug: "",
  description: "",
  seoTitle: "",
  ogImage: "",
  noindex: false,
  post: false,
  date: "",
};

/**
 * Yeni yazının blokları: yazı başlığı ve yazı metni.
 *
 * Geri bağlantısı listenin olduğu sayfaya gidiyor ("Blog yazıları" bloğu
 * hangi sayfadaysa); liste henüz yoksa ana sayfaya. Etiket sitenin dilinde,
 * çünkü ziyaretçi görecek.
 */
function yaziBloklari(site: Site, slug: string): SiteNode[] {
  // İki dilli sitede yazının kendi dilindeki liste ve o dilde etiket.
  const liste = ayniDildekiler(site.pages, slug, site.meta).find((p) => p.nodes.some((n) => n.type === "BlogList"));
  const tr = sayfaDili(slug, site.meta).toLowerCase().startsWith("tr");
  const kimlik = (tip: string) => `${tip}-${yeniKimlik()}`;
  return [
    {
      id: kimlik("PostHeader"),
      type: "PostHeader",
      props: {
        ...postHeaderConfig.defaultProps,
        backLink: {
          label: tr ? "Tüm yazılar" : "All posts",
          href: sayfaYolu(liste?.slug ?? (ikinciDildeMi(slug, ikinciDil(site.meta)) ? (ikinciDil(site.meta) as string) : ANA_SAYFA)),
        },
      },
    },
    { id: kimlik("Article"), type: "Article", props: { ...articleConfig.defaultProps } },
  ];
}

/**
 * Başlık, adres ve açıklama alanları — ekleme ve düzenleme formu ortak.
 * Arama ve paylaşım ayarları yalnızca düzenlemede (`ayrinti`): yeni sayfa
 * açarken sorulacak şey adı ve adresi, gerisi varsayılanla iyi çalışıyor.
 */
function SayfaFormu({
  lang,
  site,
  taslak,
  anaSayfaMi,
  onEk = "",
  sorun,
  ayrinti = false,
  onChange,
  onSlugYaz,
}: {
  lang: Lang;
  site: Site;
  taslak: Taslak;
  /** Bir dilin ana sayfası (adresi sabit). */
  anaSayfaMi: boolean;
  /**
   * İkinci dilin sayfasında adresin dil ön eki ("en/"). Kutuda yalnızca
   * ondan sonrası yazılıyor; ön ek silinip sayfa öteki dile kaçmasın.
   */
  onEk?: string;
  sorun: string | null;
  ayrinti?: boolean;
  onChange: (t: Taslak) => void;
  onSlugYaz: (slug: string) => void;
}) {
  // Boş alanın yerine ne kullanılacağını yer tutucu olarak göster.
  const varsayilanBaslik = sayfaBasligi(site, { slug: taslak.slug, title: taslak.title });
  const kod = ikinciDil(site.meta);
  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1">
        <span className={rowLabel}>{ui(lang, "pageTitleLabel")}</span>
        <input
          className={control}
          maxLength={LIMIT.title}
          value={taslak.title}
          placeholder={ui(lang, "pageNewTitle")}
          onChange={(e) => onChange({ ...taslak, title: e.currentTarget.value })}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className={rowLabel}>{ui(lang, "pageSlugLabel")}</span>
        <span className="flex items-center gap-1">
          <span className="shrink-0 text-[13px] text-[#71717a]">/{onEk}</span>
          <input
            className={control}
            value={anaSayfaMi ? "" : taslak.slug.slice(onEk.length)}
            disabled={anaSayfaMi}
            spellCheck={false}
            autoCapitalize="off"
            onChange={(e) => onSlugYaz(onEk + e.currentTarget.value)}
          />
        </span>
        {anaSayfaMi ? (
          <span className={hint}>
            {kod && taslak.slug === kod
              ? ui(lang, "pageAltHomeSlug", { name: dilAdi(kod), code: kod })
              : ui(lang, "pageHomeSlug")}
          </span>
        ) : sorun ? (
          <span className={hata}>{sorun}</span>
        ) : (
          <span className={hint}>{ui(lang, "pageSlugHint")}</span>
        )}
      </label>
      <label className="flex flex-col gap-1">
        <span className={rowLabel}>{ui(lang, "pageDescLabel")}</span>
        <textarea
          className={`${control} min-h-[60px]`}
          maxLength={LIMIT.description}
          value={taslak.description}
          onChange={(e) => onChange({ ...taslak, description: e.currentTarget.value })}
        />
        <span className={hint}>{ui(lang, "pageDescHint")}</span>
      </label>
      {!anaSayfaMi ? (
        <div className="flex flex-col gap-2">
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={taslak.post}
              onChange={(e) =>
                onChange({
                  ...taslak,
                  post: e.currentTarget.checked,
                  date: taslak.date || bugun(),
                })
              }
            />
            <span className="flex flex-col gap-0.5">
              <span className={rowLabel}>{ui(lang, "pagePostLabel")}</span>
              <span className={hint}>{ui(lang, "pagePostHint")}</span>
            </span>
          </label>
          {taslak.post ? (
            <label className="flex flex-col gap-1 pl-6">
              <span className={rowLabel}>{ui(lang, "pagePostDate")}</span>
              <input
                type="date"
                className={control}
                value={taslak.date}
                required
                onChange={(e) => onChange({ ...taslak, date: e.currentTarget.value })}
              />
            </label>
          ) : null}
        </div>
      ) : null}
      {ayrinti ? (
        <fieldset className="flex flex-col gap-3 border-t border-[#ececee] pt-3">
          <legend className="pr-2 text-[11px] font-semibold uppercase tracking-wide text-[#71717a]">
            {ui(lang, "pageSeoLegend")}
          </legend>
          <label className="flex flex-col gap-1">
            <span className={rowLabel}>{ui(lang, "pageSeoTitleLabel")}</span>
            <input
              className={control}
              maxLength={LIMIT.title}
              value={taslak.seoTitle}
              placeholder={varsayilanBaslik}
              onChange={(e) => onChange({ ...taslak, seoTitle: e.currentTarget.value })}
            />
            <span className={hint}>{ui(lang, "pageSeoTitleHint")}</span>
          </label>
          <label className="flex flex-col gap-1">
            <span className={rowLabel}>{ui(lang, "pageOgLabel")}</span>
            <input
              className={control}
              value={taslak.ogImage}
              placeholder={site.meta.ogImage || "https://..."}
              spellCheck={false}
              autoCapitalize="off"
              onChange={(e) => onChange({ ...taslak, ogImage: e.currentTarget.value })}
            />
            <span className={hint}>{ui(lang, "pageOgHint")}</span>
          </label>
          {!anaSayfaMi ? (
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={taslak.noindex}
                onChange={(e) => onChange({ ...taslak, noindex: e.currentTarget.checked })}
              />
              <span className="flex flex-col gap-0.5">
                <span className={rowLabel}>{ui(lang, "pageNoindexLabel")}</span>
                <span className={hint}>{ui(lang, "pageNoindexHint")}</span>
              </span>
            </label>
          ) : null}
        </fieldset>
      ) : null}
    </div>
  );
}

export function PagesPanel({
  lang,
  site,
  guncelSite,
  aktifSlug,
  onSelect,
  onAdd,
  onUpdate,
  onDelete,
  onMove,
  onTranslate,
  onClose,
}: {
  lang: Lang;
  site: Site;
  /**
   * Tuvaldeki son hâl. `site` sayfa listesi için yeterli ama açık sayfanın
   * blokları her tuşa basışta ona yazılmıyor; silmeden önce sayılan
   * bağlantılar güncel olmalı.
   */
  guncelSite: () => Site;
  aktifSlug: string;
  onSelect: (slug: string) => void;
  onAdd: (yeni: YeniSayfa) => void;
  onUpdate: (slug: string, degisiklik: SayfaDegisikligi) => void;
  onDelete: (slug: string) => void;
  onMove: (slug: string, yon: -1 | 1) => void;
  /** Sayfanın ikinci dildeki hâlini aç (iki dilli sitede). */
  onTranslate?: (slug: string) => void;
  onClose: () => void;
}) {
  const tabanAd = lang === "tr" ? "sayfa" : "page";
  // Blok sayıları canlı: açık sayfaya blok eklenince panel de görsün.
  const ozet = useSayfalar();
  const blokSayisi = (p: Page) => ozet.sayfalar.find((o) => o.slug === p.slug)?.bloklar ?? p.nodes.length;
  /** Düzenlenen sayfanın slug'ı; null: düzenleme formu kapalı. */
  const [duzenlenen, setDuzenlenen] = useState<string | null>(null);
  const [taslak, setTaslak] = useState<Taslak>(BOS_TASLAK);
  const [ekleme, setEkleme] = useState<Taslak | null>(null);
  // Kullanıcı adresi kendisi yazana kadar adres başlıktan türetiliyor.
  const [slugElle, setSlugElle] = useState(false);
  const [menuyeEkle, setMenuyeEkle] = useState(true);
  const kod = ikinciDil(site.meta);
  const onEkOf = (slug: string) => (kod && ikinciDildeMi(slug, kod) && slug !== kod ? `${kod}/` : "");

  // Menü, yeni sayfanın kendi dilinin ana sayfasında aranıyor.
  const eklemeOnEki = ekleme ? onEkOf(ekleme.slug) : "";
  const menuVar = guncelSite()
    .pages.find((p) => p.slug === (eklemeOnEki && kod ? kod : ANA_SAYFA))
    ?.nodes.some((n) => MENU_TIPLERI.includes(n.type));
  const digerSluglari = (haric: string | null) =>
    site.pages.map((p) => p.slug).filter((s) => s !== haric);
  const sorunMetni = (slug: string, haric: string | null) => {
    const anahtar = slugSorunu(slug, digerSluglari(haric), kod);
    return anahtar ? ui(lang, anahtar) : null;
  };

  const eklemeyiAc = () => {
    setDuzenlenen(null);
    setSlugElle(false);
    setMenuyeEkle(true);
    setEkleme({ ...BOS_TASLAK, slug: bosSlug(site, "", tabanAd) });
  };

  const ekle = () => {
    if (!ekleme || sorunMetni(ekleme.slug, null)) return;
    const yazi = ekleme.post && TARIH.test(ekleme.date);
    onAdd({
      title: ekleme.title.trim() || ui(lang, "pageNewTitle"),
      slug: ekleme.slug,
      description: ekleme.description.trim() || undefined,
      menuyeEkle: Boolean(menuVar) && menuyeEkle,
      ...(yazi ? { post: { date: ekleme.date }, nodes: yaziBloklari(guncelSite(), ekleme.slug) } : {}),
    });
    setEkleme(null);
  };

  const duzenlemeyiAc = (p: Page) => {
    setEkleme(null);
    setDuzenlenen(p.slug);
    setTaslak({
      title: p.title,
      slug: p.slug,
      description: p.description ?? "",
      seoTitle: p.seoTitle ?? "",
      ogImage: p.ogImage ?? "",
      noindex: Boolean(p.noindex),
      post: Boolean(p.post),
      date: p.post?.date ?? "",
    });
  };

  const kaydet = (p: Page) => {
    const anaSayfaMi = dilAnaSayfasiMi(p.slug, site.meta);
    if (!anaSayfaMi && sorunMetni(taslak.slug, p.slug)) return;
    onUpdate(p.slug, {
      title: taslak.title.trim() || p.title,
      slug: anaSayfaMi ? undefined : taslak.slug,
      description: taslak.description.trim() || undefined,
      seoTitle: taslak.seoTitle.trim() || undefined,
      ogImage: taslak.ogImage.trim() || undefined,
      noindex: !anaSayfaMi && taslak.noindex ? true : undefined,
      post: !anaSayfaMi && taslak.post && TARIH.test(taslak.date) ? { date: taslak.date } : undefined,
    });
    setDuzenlenen(null);
  };

  const sil = (p: Page) => {
    // Kaç bağlantının gideceğini önceden söyle: menüdeki bağlantı da siliniyor.
    const { kaldirilan } = sayfaSil(guncelSite(), p.slug);
    const soru = kaldirilan
      ? ui(lang, "pageDeleteConfirmLinks", { title: p.title, count: kaldirilan })
      : ui(lang, "pageDeleteConfirm", { title: p.title });
    if (!window.confirm(soru)) return;
    if (duzenlenen === p.slug) setDuzenlenen(null);
    onDelete(p.slug);
  };

  return (
    <aside className="kiln-panel flex h-full w-full flex-col overflow-y-auto bg-white">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-[#ececee] bg-white/95 px-5 py-3.5 backdrop-blur">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#18181b]">{ui(lang, "pagesTitle")}</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-2.5 py-1 text-[12px] font-medium text-[#71717a] hover:bg-[#f4f4f5] hover:text-[#18181b]"
        >
          {ui(lang, "close")}
        </button>
      </header>

      <ul className="border-b border-[#ececee]">
        {site.pages.map((p, i) => {
          const aktif = p.slug === aktifSlug;
          const anaSayfaMi = p.slug === ANA_SAYFA;
          // Bir dilin ana sayfası: adresi sabit. İkinci dilinki yine de silinmiyor.
          const dilAnasi = dilAnaSayfasiMi(p.slug, site.meta);
          const ikincide = Boolean(kod) && ikinciDildeMi(p.slug, kod);
          const es = kod ? ceviriEsi(site.pages, p.slug, site.meta) : null;
          const esSayfa = es === null ? undefined : site.pages.find((q) => q.slug === es);
          const duzenleniyor = duzenlenen === p.slug;
          return (
            <li
              key={p.slug || "/"}
              className={`border-b border-[#f0f0f2] last:border-b-0 ${aktif ? "bg-[#f7f8ff] shadow-[inset_3px_0_0_#6366f1]" : ""}`}
            >
              <div className="flex items-center gap-0.5 px-3 py-2">
                <button
                  type="button"
                  className="flex min-w-0 flex-1 flex-col items-start gap-0.5 rounded-lg px-2 py-1.5 text-left hover:bg-black/[0.03]"
                  aria-current={aktif ? "page" : undefined}
                  onClick={() => onSelect(p.slug)}
                >
                  <span className="flex w-full min-w-0 items-center gap-2">
                    <span className={`min-w-0 truncate text-[13px] text-[#18181b] ${aktif ? "font-semibold" : ""}`}>
                      {p.title}
                    </span>
                    {aktif ? (
                      <span className="shrink-0 rounded-full bg-[#e0e7ff] px-2 py-0.5 text-[10px] font-medium text-[#4338ca]">
                        {ui(lang, "pageEditing")}
                      </span>
                    ) : null}
                  </span>
                  <span className="block w-full truncate text-[11px] text-[#a1a1aa]">
                    {kod ? `${(ikincide ? kod : taban(site.meta.lang)).toUpperCase()} · ` : ""}
                    {sayfaYolu(p.slug)} · {ui(lang, "pageBlocks", { count: blokSayisi(p) })}
                    {p.post ? ` · ${ui(lang, "pagePostBadge")}` : ""}
                  </span>
                </button>
                {/* Ana sayfa hep ilk: taşınamaz, silinemez. */}
                {!anaSayfaMi ? (
                  <>
                    <button
                      type="button"
                      className={kucukDugme}
                      aria-label={ui(lang, "pageMoveUp")}
                      title={ui(lang, "pageMoveUp")}
                      // Ana sayfa listenin başında olmayabilir (elle yazılmış ya
                      // da eski kayıt); taşıma ana sayfanın yerine geçmiyor.
                      disabled={i === 0 || site.pages[i - 1].slug === ANA_SAYFA}
                      onClick={() => onMove(p.slug, -1)}
                    >
                      <AsagiOkIkon boyut={15} className="rotate-180" />
                    </button>
                    <button
                      type="button"
                      className={kucukDugme}
                      aria-label={ui(lang, "pageMoveDown")}
                      title={ui(lang, "pageMoveDown")}
                      disabled={i === site.pages.length - 1 || site.pages[i + 1].slug === ANA_SAYFA}
                      onClick={() => onMove(p.slug, 1)}
                    >
                      <AsagiOkIkon boyut={15} />
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  className={kucukDugme}
                  aria-expanded={duzenleniyor}
                  aria-label={ui(lang, "pageEdit")}
                  title={ui(lang, "pageEdit")}
                  onClick={() => (duzenleniyor ? setDuzenlenen(null) : duzenlemeyiAc(p))}
                >
                  <AyarlarIkon boyut={15} />
                </button>
              </div>

              {duzenleniyor ? (
                <div className="flex flex-col gap-3 px-4 pb-4">
                  <SayfaFormu
                    lang={lang}
                    site={site}
                    taslak={taslak}
                    anaSayfaMi={dilAnasi}
                    onEk={onEkOf(p.slug)}
                    ayrinti
                    sorun={dilAnasi ? null : sorunMetni(taslak.slug, p.slug)}
                    onChange={setTaslak}
                    onSlugYaz={(slug) => setTaslak({ ...taslak, slug })}
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className={primaryButtonClass}
                      disabled={
                        !dilAnasi &&
                        (Boolean(sorunMetni(taslak.slug, p.slug)) || (taslak.post && !TARIH.test(taslak.date)))
                      }
                      onClick={() => kaydet(p)}
                    >
                      {ui(lang, "pageSave")}
                    </button>
                    <button type="button" className={buttonClass} onClick={() => setDuzenlenen(null)}>
                      {ui(lang, "pageCancel")}
                    </button>
                    {!dilAnasi ? (
                      <button
                        type="button"
                        className="ml-auto rounded px-2 py-1 text-[12px] text-[#a12a2a] hover:bg-[#fbeaea]"
                        onClick={() => sil(p)}
                      >
                        {ui(lang, "pageDelete")}
                      </button>
                    ) : null}
                  </div>
                  {/*
                    Öteki dildeki hâli: varsa ona geçiş, yoksa açma düğmesi
                    (yalnızca sitenin dilindeki sayfada; çeviri ikinci dilde
                    açılıyor). İkinci dildeki sayfa neyin çevirisi olduğunu söylüyor.
                  */}
                  {kod ? (
                    <div className="flex flex-col items-start gap-1 border-t border-[#ececee] pt-3">
                      {ikincide ? (
                        <span className={hint}>
                          {esSayfa
                            ? ui(lang, "pageTranslationOf", { name: dilAdi(kod), title: esSayfa.title })
                            : ui(lang, "pageNoTranslation")}
                        </span>
                      ) : null}
                      {esSayfa ? (
                        <button type="button" className={buttonClass} onClick={() => onSelect(esSayfa.slug)}>
                          {ui(lang, "pageOpenTranslation", { name: dilAdi(ikincide ? taban(site.meta.lang) : kod) })}
                        </button>
                      ) : !ikincide && !anaSayfaMi && onTranslate ? (
                        <button type="button" className={buttonClass} onClick={() => onTranslate(p.slug)}>
                          {ui(lang, "pageTranslate", { name: dilAdi(kod) })}
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      <div className={section}>
        {ekleme ? (
          <div className="flex flex-col gap-3">
            <SayfaFormu
              lang={lang}
              site={site}
              taslak={ekleme}
              anaSayfaMi={false}
              onEk={eklemeOnEki}
              sorun={sorunMetni(ekleme.slug, null)}
              onChange={(t) => {
                // Yazılar menüye eklenmez: listeleri blog sayfasında duruyor.
                // Kullanıcı isterse kutuyu yine işaretleyebilir.
                if (t.post !== ekleme.post) setMenuyeEkle(!t.post);
                setEkleme(slugElle ? t : { ...t, slug: bosSlug(site, t.title, tabanAd, eklemeOnEki) });
              }}
              onSlugYaz={(slug) => {
                setSlugElle(true);
                setEkleme({ ...ekleme, slug });
              }}
            />
            {kod ? (
              <fieldset className="flex flex-col gap-1">
                <legend className={rowLabel}>{ui(lang, "pageLangLabel")}</legend>
                <div className="flex gap-3">
                  {[taban(site.meta.lang), kod].map((dil, k) => (
                    <label key={dil} className="flex items-center gap-1.5 text-[13px] text-[#18181b]">
                      <input
                        type="radio"
                        name="yeni-sayfa-dili"
                        checked={(k === 1) === Boolean(eklemeOnEki)}
                        onChange={() => {
                          const onEk = k === 1 ? `${kod}/` : "";
                          const govde = ekleme.slug.slice(eklemeOnEki.length);
                          setEkleme({
                            ...ekleme,
                            slug: slugElle ? onEk + govde : bosSlug(site, ekleme.title, tabanAd, onEk),
                          });
                        }}
                      />
                      {dilAdi(dil)}
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : null}
            {menuVar ? (
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={menuyeEkle}
                  onChange={(e) => setMenuyeEkle(e.currentTarget.checked)}
                />
                <span className={rowLabel}>{ui(lang, "pageAddToMenu")}</span>
              </label>
            ) : null}
            <div className="flex items-center gap-2">
              <button
                type="button"
                className={primaryButtonClass}
                disabled={Boolean(sorunMetni(ekleme.slug, null)) || (ekleme.post && !TARIH.test(ekleme.date))}
                onClick={ekle}
              >
                {ui(lang, "pageCreate")}
              </button>
              <button type="button" className={buttonClass} onClick={() => setEkleme(null)}>
                {ui(lang, "pageCancel")}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className={`${buttonClass} w-full`} onClick={eklemeyiAc}>
            {ui(lang, "pageAdd")}
          </button>
        )}
      </div>

      <p className={`px-5 py-5 ${hint}`}>{ui(lang, "pageSharedNote")}</p>
    </aside>
  );
}
