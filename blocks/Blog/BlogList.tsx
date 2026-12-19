import { staggerProps } from "@/lib/anim";
import { bt } from "@/lib/block-text";
import { Media } from "@/lib/Media";
import { formatDate } from "@/lib/posts";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { container, heading, surface } from "@/lib/styles";
import type { Animation, PostSummary, Responsive } from "@/lib/types";

export type BlogListProps = {
  /**
   * Bölüm kimliği — HTML id niteliği. Sayfa içi çapa bağlantıları
   * (#hizmetler) buna bağlanır. Boşsa nitelik hiç basılmaz.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  /** En fazla kaç yazı. 0 ya da boş: hepsi. Ana sayfadaki "son yazılar" için. */
  limit?: number;
  /** grid: kapaklı kartlar. list: alt alta satırlar, kapaksız. */
  layout?: "grid" | "list";
  /** Kartlarda kapak görseli. Yalnızca grid düzeninde. */
  showCover?: boolean;
  /** Verilmezse temanın yoğunluk ayarından gelir. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** Sitenin dili; Render veriyor. Sabit metinler ve tarih için. */
  lang?: string;
  /**
   * Yazılar — site.json'da bu bloğun verisi değil, Render sitenin yazı
   * sayfalarından üretip veriyor (lib/posts.ts). En yeni üstte.
   */
  posts?: PostSummary[];
};

/**
 * Blog yazıları — sitedeki yazı sayfalarının listesi.
 *
 * Yazı eklemek için bu bloğa dokunulmuyor: "Blog yazısı" olarak işaretlenen
 * her sayfa burada kendiliğinden çıkıyor. Bağlantı kartın tamamını
 * kaplıyor (başlıktaki <a> ::after ile genişliyor) ama sayfada tek
 * bağlantı var: ekran okuyucu her yazıyı bir kez duyuyor.
 */
export function BlogList({
  anchorId,
  title,
  subtitle,
  limit,
  layout = "grid",
  showCover = true,
  padding,
  animation,
  lang,
  posts = [],
}: BlogListProps) {
  const list = limit && limit > 0 ? posts.slice(0, limit) : posts;
  const line = layout === "list";
  // Bölüm başlığı varsa yazı başlıkları onun altında (h3), yoksa h2.
  const HeadingTag = title ? "h3" : "h2";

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

        {list.length === 0 ? (
          <p className="text-[length:var(--fs-body)] text-[color:var(--c-muted)]">{bt(lang, "noPosts")}</p>
        ) : (
          <ul
            className={
              line
                ? "flex max-w-[820px] flex-col divide-y divide-[var(--c-border)]"
                : "grid gap-[var(--space-lg)] sm:grid-cols-2 lg:grid-cols-3"
            }
          >
            {list.map((post, i) => (
              <li
                key={post.slug}
                className={
                  line
                    ? "relative flex flex-col gap-2 py-[var(--space)] first:pt-0 md:flex-row md:gap-[var(--space-lg)]"
                    : `${surface} relative flex flex-col overflow-hidden`
                }
                {...staggerProps(animation, i)}
              >
                {/* Kapağı olmayan yazıda yer tutucu yok: "görsel eklenmedi"
                    yazan bir kutu ziyaretçiye gösterilecek bir şey değil. */}
                {!line && showCover && post.cover ? (
                  <div>
                    <Media
                      image={post.cover}
                      lang={lang}
                      className="aspect-[16/9] w-full object-cover"
                      width={1600}
                      height={900}
                      sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
                    />
                  </div>
                ) : null}
                {line ? dateText(post.date, lang, "md:w-40 md:shrink-0 md:pt-1") : null}
                <div className={`flex flex-col gap-2 ${line ? "md:flex-1" : "p-[var(--space)]"}`}>
                  {line ? null : dateText(post.date, lang)}
                  <HeadingTag className={`${heading} text-[length:var(--fs-h3)] text-balance`}>
                    {/* Bağlantının ::after'ı bütün kartı kaplıyor, kart tıklanabilir.
                        Odak çerçevesi o katmanın İÇİNE çiziliyor (eksi kayma): dışına
                        çizilince kartın overflow-hidden'ı onu tamamen kırpıyor,
                        klavyeyle gezen ziyaretçi hangi kartta olduğunu göremiyordu. */}
                    <a
                      href={post.href}
                      className="after:absolute after:inset-0 hover:text-[color:var(--c-primary)] focus-visible:outline-none focus-visible:after:rounded-[var(--radius)] focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-[var(--c-primary)]"
                    >
                      {post.title}
                    </a>
                  </HeadingTag>
                  {post.excerpt ? (
                    <p className="max-w-[65ch] leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
                      {post.excerpt}
                    </p>
                  ) : null}
                  {/* Görsel ipucu; bağlantı zaten başlıkta, ikinci kez okunmasın. */}
                  <span aria-hidden="true" className="text-[length:var(--fs-body)] font-medium text-[color:var(--c-primary)]">
                    {bt(lang, "readMore")} →
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Reveal>
    </section>
  );
}

function dateText(date: string, lang: string | undefined, extra = "") {
  return (
    <time dateTime={date} className={`text-[length:var(--fs-body)] text-[color:var(--c-muted)] ${extra}`}>
      {formatDate(date, lang)}
    </time>
  );
}
