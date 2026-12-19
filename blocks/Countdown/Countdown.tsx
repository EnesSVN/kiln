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
  clientRender?: boolean;
  /** Verilmezse temanın yoğunluk ayarından gelir. */
  padding?: Responsive<number>;
  animation?: Animation;
};

const DATE = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
const OFFSET = /^[+-](0\d|1[0-4]):(00|30|45)$/;

/**
 * Hedef an (ms) ya da null. Takvimde olmayan gün ("2027-02-30"), bozuk
 * saat ya da fark null döner; blok o zaman sayacı basmaz, editör uyarır.
 */
export function countdownTarget(date: unknown, time?: unknown, offset?: unknown): number | null {
  if (typeof date !== "string" || !DATE.test(date)) return null;
  const hours = typeof time === "string" && time.trim() ? time.trim() : "00:00";
  const diff = typeof offset === "string" && offset.trim() ? offset.trim() : "+00:00";
  if (!TIME.test(hours) || !OFFSET.test(diff)) return null;
  const an = Date.parse(`${date}T${hours}:00${diff}`);
  // Date.parse 31 Şubat'ı 3 Mart'a kaydırıyor; gün geri okununca anlaşılıyor.
  if (Number.isNaN(an) || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date) return null;
  return an;
}

/** Kalan süre gün/saat/dakika/saniye olarak. Geçmişse hepsi sıfır. */
export function timeLeft(target: number, now: number) {
  const s = Math.max(0, Math.floor((target - now) / 1000));
  return { day: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60 };
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/**
 * Sayfa başına bir kez çalışır, saniyede bir sayfadaki her sayacı günceller.
 * Hedef an data-target'te (ms). Süre dolunca kutular gizlenip bitiş metni
 * açılıyor.
 */
export const COUNTDOWN_SCRIPT = `(function(){
if(window.__kilnCountdown)return;window.__kilnCountdown=1;
function pad(n){return n<10?"0"+n:""+n}
function tick(){document.querySelectorAll("[data-kiln-countdown]").forEach(function(box){
var left=Math.max(0,+box.getAttribute("data-target")-Date.now()),s=Math.floor(left/1e3);
function put(unit,v){var e=box.querySelector('[data-kiln-countdown-unit="'+unit+'"]');if(e&&e.textContent!==v)e.textContent=v}
put("days",""+Math.floor(s/86400));put("hours",pad(Math.floor(s%86400/3600)));put("minutes",pad(Math.floor(s%3600/60)));put("seconds",pad(s%60));
var ended=left<=0,boxes=box.querySelector("[data-kiln-countdown-boxes]"),done=box.querySelector("[data-kiln-countdown-ended]");
if(boxes)boxes.hidden=ended;if(done)done.hidden=!ended})}
tick();setInterval(tick,1000);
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
  clientRender,
}: CountdownProps) {
  const target = countdownTarget(date, time, offset);
  const remaining = target === null ? null : timeLeft(target, Date.now());
  const done = target !== null && target <= Date.now();
  /*
    Yazılı tarih, hedefin KENDİ yerel saatinde: gün ve saat yazıldığı gibi
    UTC'de biçimleniyor. Ziyaretçinin saat dilimine çevrilseydi "19:00"
    yazılan bir etkinlik başka ülkeden "01:00" görünürdü.
  */
  const withLabel =
    target === null
      ? ""
      : new Intl.DateTimeFormat(lang || "en", {
          dateStyle: "long",
          ...(typeof time === "string" && time.trim() ? { timeStyle: "short" as const } : {}),
          timeZone: "UTC",
        }).format(new Date(`${date}T${typeof time === "string" && time.trim() ? time.trim() : "00:00"}:00Z`));
  const units = remaining
    ? ([
        ["days", String(remaining.day), bt(lang, "countdownDays")],
        ["hours", pad2(remaining.hours), bt(lang, "countdownHours")],
        ["minutes", pad2(remaining.minutes), bt(lang, "countdownMinutes")],
        ["seconds", pad2(remaining.seconds), bt(lang, "countdownSeconds")],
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
        {target !== null ? (
          <div data-kiln-countdown="" data-target={target} className="flex flex-col items-center gap-[var(--space)]">
            <div
              data-kiln-countdown-boxes=""
              hidden={done}
              aria-hidden="true"
              className="mt-[calc(var(--space)/2)] grid grid-cols-4 gap-[calc(var(--space)/2)] sm:gap-[var(--space)]"
            >
              {units.map(([name, value, label]) => (
                <div key={name} className={`${surface} flex min-w-[4.5rem] flex-col items-center px-2 py-[var(--space)] sm:min-w-[6rem]`}>
                  {/* Sunucu ile tarayıcı arasında saniye değişebiliyor; betik
                      sayıyı zaten düzeltiyor, React fark için uyarmasın. */}
                  <span
                    suppressHydrationWarning
                    data-kiln-countdown-unit={name}
                    className="font-[family-name:var(--font-heading)] text-[length:var(--fs-h2)] font-semibold leading-[1.15] tabular-nums text-[color:var(--c-primary)]"
                  >
                    {value}
                  </span>
                  <span className="text-[length:var(--fs-body)] text-[color:var(--c-muted)]">{label}</span>
                </div>
              ))}
            </div>
            <p
              data-kiln-countdown-ended=""
              hidden={!done}
              className="text-[length:var(--fs-h3)] font-medium text-[color:var(--c-fg)]"
            >
              {endedText}
            </p>
            <p className="text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
              <time dateTime={new Date(target).toISOString()}>{withLabel}</time>
            </p>
          </div>
        ) : null}
        {cta?.label && cta.href ? (
          <a href={cta.href} className={`${btnPrimary} mt-[calc(var(--space)/2)]`}>
            {cta.label}
          </a>
        ) : null}
      </Reveal>
      {target !== null && !clientRender ? <script dangerouslySetInnerHTML={{ __html: COUNTDOWN_SCRIPT }} /> : null}
    </section>
  );
}
