import { bt } from "@/lib/block-text";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { btnPrimary, container, heading } from "@/lib/styles";
import type { Animation, Responsive } from "@/lib/types";

export type NewsletterProps = {
  /**
   * Bölüm kimliği — HTML id niteliği. Sayfa içi çapa bağlantıları
   * (#hizmetler) buna bağlanır. Boşsa nitelik hiç basılmaz.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  /**
   * Bülten servisinin form adresi (Mailchimp, Buttondown, Brevo…). Boşsa
   * form HİÇ BASILMAZ: gönderilen adres hiçbir yere gitmezdi.
   */
  formAction?: string;
  /** Servisin e-posta alanına verdiği ad: çoğunda "email", Mailchimp'te "EMAIL". */
  fieldName?: string;
  /** E-posta kutusunun etiketi. Boşsa sitenin dilinde "E-posta". */
  emailLabel?: string;
  buttonLabel?: string;
  /** Formun altındaki küçük not: "İstediğin zaman ayrılabilirsin." */
  note?: string;
  /** Sitenin dili; Render veriyor. Sabit metinler için. */
  lang?: string;
  /** Verilmezse temanın yoğunluk ayarından gelir. */
  padding?: Responsive<number>;
  animation?: Animation;
};

const input =
  "min-h-[44px] w-full flex-1 rounded-[var(--radius)] border border-[color:var(--c-field)] bg-[var(--c-surface)] px-[calc(var(--space)/2)] text-[length:var(--fs-body)] text-[color:var(--c-fg)] outline-none focus-visible:border-[color:var(--c-primary)] focus-visible:ring-2 focus-visible:ring-[var(--c-primary)]";

/** Servise giden alan adı: harf, rakam, _ - [ ]. Başka bir şey "email"e düşer. */
export function newsletterFieldName(name: unknown): string {
  const clean = typeof name === "string" ? name.trim() : "";
  return /^[A-Za-z0-9_\-[\]]{1,64}$/.test(clean) ? clean : "email";
}

/**
 * Bülten kaydı — tek e-posta kutusu ve düğme. JavaScript yok: form, bülten
 * servisinin adresine düz bir POST atıyor, teşekkür sayfasını servis
 * gösteriyor. Arka uç olmadığı için adresi kaydeden servis.
 */
export function Newsletter({
  anchorId,
  title,
  subtitle,
  formAction,
  fieldName,
  emailLabel,
  buttonLabel,
  note,
  lang,
  padding,
  animation,
}: NewsletterProps) {
  const target = typeof formAction === "string" ? formAction.trim() : "";
  const label = (typeof emailLabel === "string" ? emailLabel.trim() : "") || bt(lang, "formEmail");
  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-surface)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal anim={animation} className={`${container} flex flex-col items-center gap-[var(--space)] text-center`}>
        {title ? <h2 className={`${heading} text-[length:var(--fs-h2)] text-balance`}>{title}</h2> : null}
        {subtitle ? (
          <p className="whitespace-pre-line max-w-[65ch] leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
            {subtitle}
          </p>
        ) : null}
        {target ? (
          <form
            action={target}
            method="post"
            className="mt-[calc(var(--space)/2)] flex w-full max-w-[480px] flex-col gap-[calc(var(--space)/2)] sm:flex-row"
          >
            <label className="flex flex-1">
              <span className="sr-only">{label}</span>
              <input
                className={input}
                type="email"
                name={newsletterFieldName(fieldName)}
                autoComplete="email"
                placeholder={label}
                required
              />
            </label>
            <button type="submit" className={`${btnPrimary} shrink-0`}>
              {typeof buttonLabel === "string" || buttonLabel == null
                ? buttonLabel?.trim() || bt(lang, "newsletterSubscribe")
                : buttonLabel}
            </button>
          </form>
        ) : null}
        {note ? (
          <p className="whitespace-pre-line text-[length:var(--fs-body)] leading-[1.6] text-[color:var(--c-muted)]">{note}</p>
        ) : null}
      </Reveal>
    </section>
  );
}
