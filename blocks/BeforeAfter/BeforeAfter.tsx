import { bt } from "@/lib/block-text";
import { Media } from "@/lib/Media";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { container, frame, heading } from "@/lib/styles";
import type { Animation, Image, Responsive } from "@/lib/types";

export type BeforeAfterProps = {
  /**
   * Bölüm kimliği — HTML id niteliği. Sayfa içi çapa bağlantıları
   * (#hizmetler) buna bağlanır. Boşsa nitelik hiç basılmaz.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  /** Soldaki görsel. İki görsel aynı kadrajda çekilmiş olmalı. */
  before: Image;
  after: Image;
  /** Görselin köşesindeki etiket. Boşsa sitenin dilinde "Önce" / "Sonra". */
  beforeLabel?: string;
  afterLabel?: string;
  /** Ayracın açılıştaki yeri, soldan yüzde olarak. */
  start?: number;
  /** Görsel oranı. */
  ratio?: "16/9" | "4/3" | "1/1";
  /** Sitenin dili; Render veriyor. Sabit metinler için. */
  lang?: string;
  /** Editör tuvali gibi istemcide çizilen yerlerde sürgü betiği basılmaz. */
  clientRender?: boolean;
  /** Verilmezse temanın yoğunluk ayarından gelir. */
  padding?: Responsive<number>;
  animation?: Animation;
};

// Tailwind sınıfları düz metin olmalı — şablonla üretilemez.
const RATIO = {
  "16/9": { classes: "aspect-[16/9]", w: 1600, h: 900 },
  "4/3": { classes: "aspect-[4/3]", w: 1600, h: 1200 },
  "1/1": { classes: "aspect-square", w: 1200, h: 1200 },
} as const;

/**
 * Sayfa başına bir kez çalışır. Kaydırıcı sürüklenince ayracın yerini
 * (--split) günceller. Sayfa yeniden açılınca tarayıcının hatırladığı
 * kaydırıcı değeri de ayraca yansıtılıyor.
 */
export const BEFORE_AFTER_SCRIPT = `(function(){
if(window.__kilnBeforeAfter)return;window.__kilnBeforeAfter=1;
var d=document;
function update(s){var box=s.closest("[data-kiln-before-after]");if(box)box.style.setProperty("--split",s.value+"%")}
d.addEventListener("input",function(e){var s=e.target;if(s&&s.matches&&s.matches("[data-kiln-before-after-slider]"))update(s)});
function updateAll(){d.querySelectorAll("[data-kiln-before-after-slider]").forEach(update)}
if(d.readyState==="loading")d.addEventListener("DOMContentLoaded",updateAll);else updateAll();
})();`;

/** Ayracın yeri 0-100 arasına sıkıştırılıyor; sayı değilse ortası. */
function position(start: unknown): number {
  const n = typeof start === "number" && Number.isFinite(start) ? start : 50;
  return Math.min(100, Math.max(0, Math.round(n)));
}

/**
 * Önce-sonra — iki görsel üst üste, aradaki ayraç sürüklenerek karşılaştırılır.
 *
 * Ayraç görünmez bir kaydırıcı (input type="range"): klavyeyle ok
 * tuşlarıyla, dokunmatikte parmakla, ekran okuyucuyla da kullanılabiliyor.
 * Kaydırıcıyı görsele bağlayan tek şey küçük bir satır içi script; istemci
 * bileşeni yok (kural 6). JavaScript kapalıyken iki görsel açılış
 * konumunda bölünmüş görünür ve kaydırıcı gizlenir.
 *
 * Üstteki "önce" görseli kesilmiyor, yalnızca kırpma yolu (clip-path) ile
 * sağı gizleniyor: iki görsel aynı boyda kalıyor, kaymıyor.
 */
export function BeforeAfter({
  anchorId,
  title,
  subtitle,
  before,
  after,
  beforeLabel,
  afterLabel,
  start,
  ratio = "4/3",
  lang,
  padding,
  animation,
  clientRender,
}: BeforeAfterProps) {
  const aspectRatio = RATIO[ratio] ?? RATIO["4/3"];
  const first = position(start);
  const label = "pointer-events-none absolute top-[calc(var(--space)/2)] rounded-[var(--radius)] bg-[var(--c-bg)] px-2 py-1 text-[length:var(--fs-body)] font-medium text-[color:var(--c-fg)]";
  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal anim={animation} className={`${container} flex flex-col gap-[var(--space-lg)]`}>
        {title || subtitle ? (
          <div className="flex flex-col gap-[var(--space)]">
            {title ? <h2 className={`${heading} text-[length:var(--fs-h2)] text-balance`}>{title}</h2> : null}
            {subtitle ? (
              <p className="whitespace-pre-line max-w-[65ch] leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
                {subtitle}
              </p>
            ) : null}
          </div>
        ) : null}

        <div
          data-kiln-before-after=""
          className={`${frame} relative ${aspectRatio.classes} select-none`}
          style={{ "--split": `${first}%` } as React.CSSProperties}
        >
          <Media
            image={after}
            className="absolute inset-0 h-full w-full object-cover"
            width={aspectRatio.w}
            height={aspectRatio.h}
            sizes="(min-width: 1200px) 1200px, 100vw"
            lang={lang}
          />
          <div className="absolute inset-0" style={{ clipPath: "inset(0 calc(100% - var(--split)) 0 0)" }}>
            <Media
              image={before}
              className="absolute inset-0 h-full w-full object-cover"
              width={aspectRatio.w}
              height={aspectRatio.h}
              sizes="(min-width: 1200px) 1200px, 100vw"
              lang={lang}
            />
          </div>
          <span className={`${label} left-[calc(var(--space)/2)]`}>{beforeLabel || bt(lang, "before")}</span>
          <span className={`${label} right-[calc(var(--space)/2)]`}>{afterLabel || bt(lang, "after")}</span>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-[var(--c-bg)]"
            style={{ left: "var(--split)" }}
          >
            <span className="absolute top-1/2 left-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--c-bg)] text-[color:var(--c-fg)]">
              <svg className="h-5 w-5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M7 6l-4 4 4 4M13 6l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            defaultValue={first}
            aria-label={bt(lang, "compareSlider")}
            data-kiln-before-after-slider=""
            className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0 [@media(scripting:none)]:hidden"
          />
        </div>
      </Reveal>
      {clientRender ? null : <script dangerouslySetInnerHTML={{ __html: BEFORE_AFTER_SCRIPT }} />}
    </section>
  );
}
