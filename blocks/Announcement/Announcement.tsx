import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { container } from "@/lib/styles";
import type { Animation, Link, Responsive } from "@/lib/types";

export type AnnouncementProps = {
  /**
   * Bölüm kimliği — HTML id niteliği. Sayfa içi çapa bağlantıları
   * (#hizmetler) buna bağlanır. Boşsa nitelik hiç basılmaz.
   */
  anchorId?: string;
  /** Tek cümle: "Ocak boyunca keşif ücretsiz." */
  text: string;
  /** Metnin yanındaki bağlantı. Etiketi boşsa çıkmaz. */
  link?: Link;
  /** primary: vurgu renginde şerit. surface: kart tonunda, daha sakin. */
  tone?: "primary" | "surface";
  /** Verilmezse temanın yoğunluk ayarından gelir (ince şerit boşluğu). */
  padding?: Responsive<number>;
  animation?: Animation;
};

/**
 * Duyuru şeridi — sayfanın en üstünde ince bir kampanya ya da haber satırı.
 *
 * Kapatma düğmesi bilerek yok: kapatılan şeridin kapalı kalması için
 * istemci bileşeni ve tarayıcı deposu gerekirdi. Duyuru bittiğinde
 * editörden kaldırılıyor. Boşluk --pad-band'dan; header ile aynı incelik.
 */
export function Announcement({
  anchorId,
  text,
  link,
  tone = "primary",
  padding,
  animation,
}: AnnouncementProps) {
  const birincil = tone === "primary";
  return (
    <div
      id={anchorId || undefined}
      className={`${birincil ? "bg-[var(--c-primary)] text-[color:var(--c-primary-fg)]" : "bg-[var(--c-surface)] text-[color:var(--c-fg)]"} ${padding === undefined ? "p-[var(--pad-band)]" : resp(padding, "p")}`}
    >
      <Reveal
        anim={animation}
        className={`${container} flex flex-wrap items-center justify-center gap-x-[var(--space)] text-center text-[length:var(--fs-body)] leading-[1.4]`}
      >
        {text ? <p className="py-2">{text}</p> : null}
        {link?.label && link.href ? (
          <a
            href={link.href}
            className="inline-flex min-h-[44px] items-center font-medium underline underline-offset-4 transition-opacity hover:opacity-80"
          >
            {link.label}
          </a>
        ) : null}
      </Reveal>
    </div>
  );
}
