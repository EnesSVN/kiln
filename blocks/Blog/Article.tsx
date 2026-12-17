import type { ReactNode } from "react";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { type Inline, parseRichText } from "@/lib/rich-text";
import { heading } from "@/lib/styles";
import type { Animation, Responsive } from "@/lib/types";

export type ArticleProps = {
  /**
   * Bölüm kimliği — HTML id niteliği. Sayfa içi çapa bağlantıları
   * (#hizmetler) buna bağlanır. Boşsa nitelik hiç basılmaz.
   */
  anchorId?: string;
  /**
   * Yazının metni. Boş satır yeni paragraf; "## " ara başlık, "### " küçük
   * başlık, "- " madde, "1. " sıralı madde, "> " alıntı. Satır içinde
   * **kalın**, *eğik* ve [bağlantı](https://…). Kurallar lib/rich-text.ts.
   */
  body: string;
  /** Verilmezse temanın yoğunluk ayarından gelir. */
  padding?: Responsive<number>;
  animation?: Animation;
};

const paragraf = "leading-[1.7] text-[length:var(--fs-body)] text-pretty text-[color:var(--c-fg)]";

/**
 * Yazı metni — uzun okuma için tek sütun.
 *
 * Satır 68 karakterde kesiliyor: daha genişi gözü satır başına dönerken
 * yoruyor. Bir blog yazısının gövdesi olarak tasarlandı ama her sayfada
 * kullanılabiliyor (gizlilik metni, kullanım koşulları).
 *
 * Metin düz yazıdan ayrıştırılıyor, HTML olarak basılmıyor: yazıdaki "<"
 * sayfada harf olarak görünüyor.
 */
export function Article({ anchorId, body, padding, animation }: ArticleProps) {
  const bloklar = parseRichText(typeof body === "string" ? body : "");

  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal anim={animation} className="mx-auto flex w-full max-w-[68ch] flex-col gap-[var(--space)]">
        {bloklar.map((b, i) => {
          switch (b.type) {
            case "h2":
              return (
                <h2 key={i} className={`${heading} mt-[var(--space)] text-[length:var(--fs-h2)] text-balance`}>
                  {satirIci(b.children)}
                </h2>
              );
            case "h3":
              return (
                <h3 key={i} className={`${heading} mt-[var(--space)] text-[length:var(--fs-h3)] text-balance`}>
                  {satirIci(b.children)}
                </h3>
              );
            case "ul":
            case "ol": {
              const Liste = b.type;
              return (
                <Liste
                  key={i}
                  start={b.type === "ol" ? b.start : undefined}
                  className={`${paragraf} flex flex-col gap-2 ps-6 ${b.type === "ul" ? "list-disc" : "list-decimal"} marker:text-[color:var(--c-muted)]`}
                >
                  {b.items.map((m, j) => (
                    <li key={j}>{satirIci(m)}</li>
                  ))}
                </Liste>
              );
            }
            case "quote":
              return (
                <blockquote
                  key={i}
                  className={`${paragraf} border-s-2 border-[var(--c-primary)] ps-[var(--space)] text-[length:var(--fs-h3)] italic`}
                >
                  {satirIci(b.children)}
                </blockquote>
              );
            default:
              return (
                <p key={i} className={paragraf}>
                  {satirIci(b.children)}
                </p>
              );
          }
        })}
      </Reveal>
    </section>
  );
}

function satirIci(parcalar: Inline[]): ReactNode {
  return parcalar.map((p, i) => {
    switch (p.type) {
      case "strong":
        return <strong key={i} className="font-semibold">{satirIci(p.children)}</strong>;
      case "em":
        return <em key={i}>{satirIci(p.children)}</em>;
      case "link":
        return (
          <a
            key={i}
            href={p.href}
            className="text-[color:var(--c-primary)] underline underline-offset-2 hover:no-underline"
          >
            {satirIci(p.children)}
          </a>
        );
      default:
        return p.text;
    }
  });
}
