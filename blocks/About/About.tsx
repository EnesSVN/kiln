import { resp } from "@/lib/responsive";
import { Media } from "@/lib/Media";
import { Reveal } from "@/lib/Reveal";
import { btnPrimary, container, frame, heading } from "@/lib/styles";
import type { Animation, Image, Link, Responsive } from "@/lib/types";

export type AboutProps = {
  /**
   * Bölüm kimliği — HTML id niteliği. Sayfa içi çapa bağlantıları
   * (#hizmetler) buna bağlanır. Boşsa nitelik hiç basılmaz.
   */
  anchorId?: string;
  /** Başlığın üstündeki küçük etiket: "Hakkımızda". Boşsa basılmaz. */
  eyebrow?: string;
  title?: string;
  /** Satır sonları korunur; boş satır paragraf arası gibi görünür. */
  text?: string;
  image: Image;
  /** Görselin masaüstündeki yeri. Mobilde görsel her zaman metnin altında. */
  imagePosition?: "left" | "right";
  /** Etiketi boşsa buton çıkmaz. */
  cta?: Link;
  /** Verilmezse temanın yoğunluk ayarından gelir. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** Sitenin dili; Render veriyor. Sabit metinler için. */
  lang?: string;
};

/**
 * Hakkımızda — tek parça metin ve yanında dikey görsel.
 *
 * Özellikler bloğundan farkı: orada kısa şeritler sıralanıyor, burada tek
 * bir hikâye anlatılıyor. Metin birkaç paragraf olabildiği için görsel
 * dikey (4/5) ve metin sütunu dikeyde ortalanıyor.
 */
export function About({
  anchorId,
  eyebrow,
  title,
  text,
  image,
  imagePosition = "right",
  cta,
  padding,
  animation,
  lang,
}: AboutProps) {
  const imageLeft = imagePosition === "left";

  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal
        anim={animation}
        className={`${container} grid items-center gap-[var(--space-lg)] md:grid-cols-2`}
      >
        <div className={`flex flex-col gap-[var(--space)] ${imageLeft ? "md:order-2" : ""}`}>
          {eyebrow ? (
            <p className="text-[length:var(--fs-body)] font-medium text-[color:var(--c-primary)]">{eyebrow}</p>
          ) : null}
          {title ? (
            <h2 className={`${heading} text-[length:var(--fs-h2)] text-balance`}>{title}</h2>
          ) : null}
          {/* Tek <p>, bölünmüyor: editör bu alanı tuvalde yazılabilir bir
              öğeyle değiştiriyor, metin olarak işlenemiyor. */}
          {text ? (
            <p className="max-w-[65ch] whitespace-pre-line leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
              {text}
            </p>
          ) : null}
          {cta?.label && cta.href ? (
            <a href={cta.href} className={`${btnPrimary} mt-[var(--space)] self-start`}>
              {cta.label}
            </a>
          ) : null}
        </div>

        <div className={`${frame} ${imageLeft ? "md:order-1" : ""}`}>
          <Media
            image={image}
            lang={lang}
            className="aspect-[4/5] w-full object-cover"
            width={800}
            height={1000}
            sizes="(min-width: 768px) 50vw, 100vw"
          />
        </div>
      </Reveal>
    </section>
  );
}
