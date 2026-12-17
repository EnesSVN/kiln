import { staggerProps } from "@/lib/anim";
import { resp } from "@/lib/responsive";
import { Media } from "@/lib/Media";
import { Reveal } from "@/lib/Reveal";
import { container, frame, heading } from "@/lib/styles";
import type { Animation, Image, Responsive } from "@/lib/types";

export type TeamProps = {
  /**
   * Bölüm kimliği — HTML id niteliği. Sayfa içi çapa bağlantıları
   * (#hizmetler) buna bağlanır. Boşsa nitelik hiç basılmaz.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  members: { name: string; role?: string; bio?: string; image: Image }[];
  /** Masaüstü sütun sayısı. */
  columns?: 3 | 4;
  /** Verilmezse temanın yoğunluk ayarından gelir. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** Sitenin dili; Render veriyor. Sabit metinler için. */
  lang?: string;
};

// Tailwind sınıfları düz metin olmalı — şablonla üretilemez.
const COLS: Record<number, string> = {
  3: "sm:grid-cols-2 lg:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-4",
};

/**
 * Ekip — kare portre, isim, görev ve kısa tanıtım.
 *
 * Portre kart içinde değil, düz zeminde: kişinin yüzü öne çıksın, kart
 * yüzeyi araya girmesin. Mobilde tek sütun: dar ekranda yan yana iki
 * portre yüz seçilemeyecek kadar küçülür.
 */
export function Team({
  anchorId,
  title,
  subtitle,
  members,
  columns = 4,
  padding,
  animation,
  lang,
}: TeamProps) {
  // Bölüm başlığı boşsa kartların başlığı h2: h1'den h3'e atlamasın.
  const KartBasligi = title ? "h3" : "h2";

  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal anim={animation} className={`${container} flex flex-col gap-[var(--space-lg)]`}>
        {title || subtitle ? (
          <div className="flex flex-col gap-[var(--space)]">
            {title ? (
              <h2 className={`${heading} text-[length:var(--fs-h2)] text-balance`}>{title}</h2>
            ) : null}
            {subtitle ? (
              <p className="whitespace-pre-line max-w-[65ch] leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
                {subtitle}
              </p>
            ) : null}
          </div>
        ) : null}

        <ul className={`grid gap-[var(--space-lg)] ${COLS[columns] ?? COLS[4]}`}>
          {members.map((m, i) => (
            <li key={m.name + i} className="flex flex-col gap-[var(--space)]" {...staggerProps(animation, i)}>
              <div className={frame}>
                <Media
                  image={m.image}
                  lang={lang}
                  className="aspect-square w-full object-cover"
                  width={600}
                  height={600}
                  sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                />
              </div>
              <div className="flex flex-col gap-1">
                {m.name ? (
                  <KartBasligi className={`${heading} text-[length:var(--fs-h3)]`}>{m.name}</KartBasligi>
                ) : null}
                {m.role ? (
                  <p className="text-[length:var(--fs-body)] text-[color:var(--c-primary)]">{m.role}</p>
                ) : null}
              </div>
              {m.bio ? (
                <p className="whitespace-pre-line leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">{m.bio}</p>
              ) : null}
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}
