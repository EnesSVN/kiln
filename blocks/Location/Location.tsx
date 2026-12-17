import { bt } from "@/lib/block-text";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { btnSecondary, container, frame, heading, navLink, surface } from "@/lib/styles";
import type { Animation, Link, Responsive } from "@/lib/types";

export type LocationProps = {
  /**
   * Bölüm kimliği — HTML id niteliği. Sayfa içi çapa bağlantıları
   * (#hizmetler) buna bağlanır. Boşsa nitelik hiç basılmaz.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  /** Satır sonları korunur. */
  address?: string;
  phone?: string;
  email?: string;
  /** Her satır bir gün ya da gün aralığı: "Pazartesi–Cuma", "09:00–18:00". */
  hours: { day: string; time: string }[];
  /** Harita servisinin "yol tarifi" bağlantısı. Etiketi boşsa buton çıkmaz. */
  directions?: Link;
  /** Harita servisinin gömme (embed) adresi. Boşsa harita çıkmaz. */
  mapEmbedUrl?: string;
  /** Verilmezse temanın yoğunluk ayarından gelir. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** Sitenin dili; Render veriyor. Sabit metinler için. */
  lang?: string;
};

/**
 * Gömülecek harita adresi. Haritacıların "yerleştir" kodunun tamamı
 * (<iframe src="…">) yapıştırılınca içindeki adres alınıyor; önceden göreli
 * bir adrese dönüşüp boş çerçeve gösteriyordu. Yalnızca https adresi
 * gömülüyor; başka her şeyde harita çıkmıyor.
 */
export function haritaAdresi(girdi: string | undefined): string | null {
  let adres = (girdi ?? "").trim();
  const kod = /<iframe[^>]*\ssrc\s*=\s*(["'])(.*?)\1/i.exec(adres);
  if (kod) adres = kod[2].replace(/&amp;/g, "&");
  try {
    const url = new URL(adres);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * Saatler ve konum — adres, çalışma saatleri ve harita.
 *
 * İletişim bloğundan farkı form olmaması: dükkânı olan işletmeler için
 * "nerede ve ne zaman açık" sorusunu tek bakışta cevaplıyor. Saatler
 * tanım listesi (dl): ekran okuyucu "Cumartesi: 10:00–16:00" diye okuyor.
 * Harita yoksa bilgi kartı tam genişliğe yayılmıyor, okunur genişlikte kalıyor.
 */
export function Location({
  anchorId,
  title,
  subtitle,
  address,
  phone,
  email,
  hours,
  directions,
  mapEmbedUrl,
  padding,
  animation,
  lang,
}: LocationProps) {
  const saatler = hours.filter((h) => h.day || h.time);
  const harita = haritaAdresi(mapEmbedUrl);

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

        <div
          className={`grid items-start gap-[var(--space-lg)] ${mapEmbedUrl ? "md:grid-cols-[1fr_1.4fr]" : "max-w-[560px]"}`}
        >
          <div className={`${surface} flex flex-col gap-[var(--space-lg)] p-[var(--space-lg)]`}>
            {address || phone || email ? (
              <div className="flex flex-col gap-2 text-[length:var(--fs-body)] leading-[1.6] text-[color:var(--c-muted)]">
                {address ? <p className="whitespace-pre-line text-[color:var(--c-fg)]">{address}</p> : null}
                {phone ? (
                  <a href={`tel:${phone.replace(/\s/g, "")}`} className={navLink}>
                    {phone}
                  </a>
                ) : null}
                {email ? (
                  <a href={`mailto:${email}`} className={navLink}>
                    {email}
                  </a>
                ) : null}
              </div>
            ) : null}

            {saatler.length ? (
              <dl className="flex flex-col gap-2 text-[length:var(--fs-body)] leading-[1.6]">
                {saatler.map((h, i) => (
                  <div
                    key={h.day + i}
                    className="flex flex-wrap justify-between gap-x-[var(--space)]"
                  >
                    <dt className="text-[color:var(--c-fg)]">{h.day}</dt>
                    <dd className="text-[color:var(--c-muted)] tabular-nums">{h.time}</dd>
                  </div>
                ))}
              </dl>
            ) : null}

            {directions?.label && directions.href ? (
              <a href={directions.href} className={`${btnSecondary} self-start`}>
                {directions.label}
              </a>
            ) : null}
          </div>

          {harita ? (
            <div className={frame}>
              {/* Harita çerçevesi sayfayı yönlendiremesin, form gönderemesin. */}
              <iframe
                src={harita}
                title={bt(lang, "locationMap")}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
                className="aspect-[4/3] w-full border-0"
              />
            </div>
          ) : null}
        </div>
      </Reveal>
    </section>
  );
}
