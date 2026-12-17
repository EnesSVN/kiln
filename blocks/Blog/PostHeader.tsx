import { Media } from "@/lib/Media";
import { formatDate } from "@/lib/posts";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { frame, heading } from "@/lib/styles";
import type { Animation, Image, Link, PostSummary, Responsive } from "@/lib/types";

export type PostHeaderProps = {
  /**
   * Bölüm kimliği — HTML id niteliği. Sayfa içi çapa bağlantıları
   * (#hizmetler) buna bağlanır. Boşsa nitelik hiç basılmaz.
   */
  anchorId?: string;
  /** Yazı listesine dönüş bağlantısı. Etiketi ya da adresi boşsa basılmaz. */
  backLink?: Link;
  /** Kapak görseli. Blog listesindeki kartta da bu görünür. */
  cover?: Image;
  /** Verilmezse temanın yoğunluk ayarından gelir. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** Sitenin dili; Render veriyor. Tarih için. */
  lang?: string;
  /**
   * Açık sayfanın yazı bilgisi — başlık sayfanın adı, özet açıklaması,
   * tarih sayfanın yazı tarihi. Render veriyor (lib/posts.ts); sayfa bir
   * yazı değilse boş ve blok hiçbir şey basmıyor.
   */
  post?: PostSummary;
};

/**
 * Yazı başlığı — yazı sayfasının en üstü: tarih, başlık, özet ve kapak.
 *
 * Başlık ve özet bu bloğun alanları değil, sayfanın adı ve açıklaması:
 * aynı metin listede, sekme başlığında ve paylaşım kartında da kullanılıyor;
 * ayrı yazılsaydı biri değişip öteki eski kalırdı.
 *
 * Sayfanın tek <h1>'i burada. Metin sütunu yazı metniyle (Article) aynı
 * genişlikte, kapak biraz daha geniş.
 */
export function PostHeader({ anchorId, backLink, cover, padding, animation, lang, post }: PostHeaderProps) {
  if (!post) return null;

  return (
    // <header> değil: sayfanın kökündeki <header> ekran okuyucuda sitenin
    // ana başlık bölgesi (banner) sayılıyor, o rol üst menünün.
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal anim={animation} className="mx-auto flex w-full max-w-[960px] flex-col gap-[var(--space-lg)]">
        <div className="mx-auto flex w-full max-w-[68ch] flex-col gap-[var(--space)]">
          {backLink?.label && backLink.href ? (
            <a
              href={backLink.href}
              className="inline-flex min-h-[44px] items-center self-start text-[length:var(--fs-body)] text-[color:var(--c-muted)] transition-colors hover:text-[color:var(--c-primary)]"
            >
              <span aria-hidden="true">←&nbsp;</span>
              {backLink.label}
            </a>
          ) : null}
          {post.date ? (
            <time dateTime={post.date} className="text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
              {formatDate(post.date, lang)}
            </time>
          ) : null}
          <h1 className={`${heading} text-[length:var(--fs-h1)] text-balance`}>{post.title}</h1>
          {post.excerpt ? (
            <p className="leading-[1.6] text-[length:var(--fs-h3)] text-pretty text-[color:var(--c-muted)]">
              {post.excerpt}
            </p>
          ) : null}
        </div>
        {cover?.src ? (
          <div className={frame}>
            <Media
              image={cover}
              lang={lang}
              className="aspect-[16/9] w-full object-cover"
              width={1600}
              height={900}
              sizes="(min-width: 960px) 960px, 100vw"
              eager
            />
          </div>
        ) : null}
      </Reveal>
    </section>
  );
}
