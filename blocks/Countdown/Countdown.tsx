import { bt } from "@/lib/block-text";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { btnPrimary, container, heading, surface } from "@/lib/styles";
import type { Animation, Link, Responsive } from "@/lib/types";

export type CountdownProps = {
  /**
   * Bölüm kimliği — HTML id niteliği. Sayfa içi çapa bağlantıları
   * (#hizmetler) buna bağlanır. Boşsa nitelik hiç basılmaz.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  /** Hedef gün: YYYY-AA-GG. */
  date: string;
  /** Hedef saat: SS:DD, 24 saat. Boşsa gün başı (00:00). */
  time?: string;
  /**
   * Saatin yazıldığı yerin UTC farkı: "+03:00" Türkiye. Sayım her
   * ziyaretçide aynı ana iner; ziyaretçinin kendi saat dilimi önemli değil.
   */
  offset?: string;
  /** Süre dolunca sayacın yerine çıkan metin. */
  endedText?: string;
  /** Sayacın altındaki düğme. Adresi boşsa çıkmaz. */
  cta?: Link;
  /** Sitenin dili; Render veriyor. Sabit metinler için. */
  lang?: string;
  /** Editör tuvali gibi istemcide çizilen yerlerde geri sayım betiği basılmaz. */
  istemciCizimi?: boolean;
  /** Verilmezse temanın yoğunluk ayarından gelir. */
  padding?: Responsive<number>;
  animation?: Animation;
};

const TARIH = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const SAAT = /^([01]\d|2[0-3]):([0-5]\d)$/;
const FARK = /^[+-](0\d|1[0-4]):(00|30|45)$/;

/**
 * Hedef an (ms) ya da null. Takvimde olmayan gün ("2027-02-30"), bozuk
 * saat ya da fark null döner; blok o zaman sayacı basmaz, editör uyarır.
 */
export function geriSayimHedefi(date: unknown, time?: unknown, offset?: unknown): number | null {
  if (typeof date !== "string" || !TARIH.test(date)) return null;
  const saat = typeof time === "string" && time.trim() ? time.trim() : "00:00";
  const fark = typeof offset === "string" && offset.trim() ? offset.trim() : "+00:00";
  if (!SAAT.test(saat) || !FARK.test(fark)) return null;
  const an = Date.parse(`${date}T${saat}:00${fark}`);
  // Date.parse 31 Şubat'ı 3 Mart'a kaydırıyor; gün geri okununca anlaşılıyor.
  if (Number.isNaN(an) || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date) return null;
  return an;
}

/** Kalan süre gün/saat/dakika/saniye olarak. Geçmişse hepsi sıfır. */
export function kalanSure(hedef: number, simdi: number) {
  const s = Math.max(0, Math.floor((hedef - simdi) / 1000));
  return { gun: Math.floor(s / 86400), saat: Math.floor((s % 86400) / 3600), dakika: Math.floor((s % 3600) / 60), saniye: s % 60 };
}

const iki = (n: number) => String(n).padStart(2, "0");

/**
 * Sayfa başına bir kez çalışır, saniyede bir sayfadaki her sayacı günceller.
 * Hedef an data-hedef'te (ms). Süre dolunca kutular gizlenip bitiş metni
 * açılıyor.
 */
export const GERI_SAYIM_SCRIPT = `(function(){
if(window.__kilnGeriSayim)return;window.__kilnGeriSayim=1;
function iki(n){return n<10?"0"+n:""+n}
function tur(){document.querySelectorAll("[data-kiln-geri-sayim]").forEach(function(k){
var f=Math.max(0,+k.getAttribute("data-hedef")-Date.now()),s=Math.floor(f/1e3);
function yaz(a,v){var e=k.querySelector('[data-kiln-geri="'+a+'"]');if(e&&e.textContent!==v)e.textContent=v}
yaz("gun",""+Math.floor(s/86400));yaz("saat",iki(Math.floor(s%86400/3600)));yaz("dakika",iki(Math.floor(s%3600/60)));yaz("saniye",iki(s%60));
var bitti=f<=0,ku=k.querySelector("[data-kiln-geri-kutular]"),bi=k.querySelector("[data-kiln-geri-bitti]");
if(ku)ku.hidden=bitti;if(bi)bi.hidden=!bitti})}
tur();setInterval(tur,1000);
})();`;

/**
 * Geri sayım — bir etkinliğe ya da kampanyanın bitişine kalan süre.
 *
 * Sayılar sayfa çizilirken hesaplanıyor, sonra satır içi script saniyede
 * bir güncelliyor. İstemci bileşeni yok (kural 6). JavaScript kapalıyken
 * sayılar sayfanın üretildiği andaki değerde kalır; bu yüzden hedef gün ve
 * saat her zaman yazıyla da görünüyor.
 *
 * Kutular ekran okuyucuya canlı bölge olarak BİLDİRİLMİYOR: saniyede bir
 * okunan sayı sayfanın geri kalanını dinlenemez yapardı. Ekran okuyucu
 * yazılı tarihi okuyor.
 */
export function Countdown({
  anchorId,
  title,
  subtitle,
  date,
  time,
  offset,
  endedText,
  cta,
  lang,
  padding,
  animation,
  istemciCizimi,
}: CountdownProps) {
  const hedef = geriSayimHedefi(date, time, offset);
  const kalan = hedef === null ? null : kalanSure(hedef, Date.now());
  const bitti = hedef !== null && hedef <= Date.now();
  /*
    Yazılı tarih, hedefin KENDİ yerel saatinde: gün ve saat yazıldığı gibi
    UTC'de biçimleniyor. Ziyaretçinin saat dilimine çevrilseydi "19:00"
    yazılan bir etkinlik başka ülkeden "01:00" görünürdü.
  */
  const yazili =
    hedef === null
      ? ""
      : new Intl.DateTimeFormat(lang || "en", {
          dateStyle: "long",
          ...(typeof time === "string" && time.trim() ? { timeStyle: "short" as const } : {}),
          timeZone: "UTC",
        }).format(new Date(`${date}T${typeof time === "string" && time.trim() ? time.trim() : "00:00"}:00Z`));
  const birimler = kalan
    ? ([
        ["gun", String(kalan.gun), bt(lang, "countdownDays")],
        ["saat", iki(kalan.saat), bt(lang, "countdownHours")],
        ["dakika", iki(kalan.dakika), bt(lang, "countdownMinutes")],
        ["saniye", iki(kalan.saniye), bt(lang, "countdownSeconds")],
      ] as const)
    : [];
  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal anim={animation} className={`${container} flex flex-col items-center gap-[var(--space)] text-center`}>
        {title ? <h2 className={`${heading} text-[length:var(--fs-h2)] text-balance`}>{title}</h2> : null}
        {subtitle ? (
          <p className="whitespace-pre-line max-w-[65ch] leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
            {subtitle}
          </p>
        ) : null}
        {hedef !== null ? (
          <div data-kiln-geri-sayim="" data-hedef={hedef} className="flex flex-col items-center gap-[var(--space)]">
            <div
              data-kiln-geri-kutular=""
              hidden={bitti}
              aria-hidden="true"
              className="mt-[calc(var(--space)/2)] grid grid-cols-4 gap-[calc(var(--space)/2)] sm:gap-[var(--space)]"
            >
              {birimler.map(([ad, deger, etiket]) => (
                <div key={ad} className={`${surface} flex min-w-[4.5rem] flex-col items-center px-2 py-[var(--space)] sm:min-w-[6rem]`}>
                  {/* Sunucu ile tarayıcı arasında saniye değişebiliyor; betik
                      sayıyı zaten düzeltiyor, React fark için uyarmasın. */}
                  <span
                    suppressHydrationWarning
                    data-kiln-geri={ad}
                    className="font-[family-name:var(--font-heading)] text-[length:var(--fs-h2)] font-semibold leading-[1.15] tabular-nums text-[color:var(--c-primary)]"
                  >
                    {deger}
                  </span>
                  <span className="text-[length:var(--fs-body)] text-[color:var(--c-muted)]">{etiket}</span>
                </div>
              ))}
            </div>
            <p
              data-kiln-geri-bitti=""
              hidden={!bitti}
              className="text-[length:var(--fs-h3)] font-medium text-[color:var(--c-fg)]"
            >
              {endedText}
            </p>
            <p className="text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
              <time dateTime={new Date(hedef).toISOString()}>{yazili}</time>
            </p>
          </div>
        ) : null}
        {cta?.label && cta.href ? (
          <a href={cta.href} className={`${btnPrimary} mt-[calc(var(--space)/2)]`}>
            {cta.label}
          </a>
        ) : null}
      </Reveal>
      {hedef !== null && !istemciCizimi ? <script dangerouslySetInnerHTML={{ __html: GERI_SAYIM_SCRIPT }} /> : null}
    </section>
  );
}
