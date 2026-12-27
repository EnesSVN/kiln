import { resp } from "@/lib/responsive";
import { bt } from "@/lib/block-text";
import { Reveal } from "@/lib/Reveal";
import { btnPrimary, container, frame, heading, navLink } from "@/lib/styles";
import type { Animation, Responsive } from "@/lib/types";

export type ContactProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If empty, the attribute is not rendered at all.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  /**
   * Email address the form goes to. Used when formAction is empty; if this
   * is empty too, the email from the contact details is used.
   */
  email: string;
  /**
   * Where the form is submitted (a form service or your own endpoint).
   * If set, the form is sent here as a plain POST; if empty, it falls back
   * to mailto.
   */
  formAction?: string;
  contact: { phone?: string; email?: string; address?: string; hours?: string };
  /** Map embed URL (e.g. an OpenStreetMap embed). If empty, no map is shown. */
  mapEmbedUrl?: string;
  /** The site's language, passed in by Render. Used for built-in text. */
  lang?: string;
  submitLabel?: string;
  /**
   * Labels of the form fields.
   *
   * They used to be hard-coded in the block, so a site in another language
   * still showed Turkish field names with no way to change them.
   */
  formLabels?: { name?: string; phone?: string; message?: string };
  /**
   * More fields between the phone and the message: an email, a date, the
   * number of guests… The key the form sends is `key` if given, otherwise
   * the label, made safe for a form service. Give a key when the form
   * service or your own endpoint relies on it: editing the label then no
   * longer changes what is sent.
   */
  extraFields?: {
    label: string;
    key?: string;
    type?: "text" | "email" | "tel" | "date" | "number" | "textarea";
    required?: boolean;
  }[];
  /** If omitted, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
};

const label = "flex flex-col gap-[calc(var(--space)/2)] text-[length:var(--fs-body)]";
// The border is required: the surface alone does not say "type here", and
// on dark themes the fields looked almost the same as the page background.
const input =
  "min-h-[44px] w-full rounded-[var(--radius)] border border-[color:var(--c-field)] bg-[var(--c-surface)] px-[calc(var(--space)/2)] py-[calc(var(--space)/2)] text-[length:var(--fs-body)] text-[color:var(--c-fg)] outline-none focus-visible:border-[color:var(--c-primary)] focus-visible:ring-2 focus-visible:ring-[var(--c-primary)]";

/**
 * Contact — form on the left, details + map on the right.
 *
 * The form needs NO JavaScript. Where it goes is chosen in this order:
 *
 * - If formAction is set, the form sends a plain POST there. There is no
 *   backend, so the submission is handled by a form service or by the site
 *   owner's own endpoint. This works in every browser and on phones.
 * - Otherwise the form's email is used, or if that is empty the email from
 *   the contact details: action="mailto:…". On submit the browser opens the
 *   visitor's email client; on phones and for webmail users nothing is
 *   sent most of the time. It is only a fallback.
 * - If there is none of these, the form is NOT rendered at all. It used to
 *   keep action="mailto:": visitors filled it in and thought they had sent
 *   it, but the message went nowhere. The editor shows a warning for this.
 */
export function Contact({
  anchorId,
  title,
  subtitle,
  email,
  formAction,
  contact,
  mapEmbedUrl,
  submitLabel,
  formLabels,
  extraFields,
  padding,
  animation,
  lang,
}: ContactProps) {
  const target = formTarget({ formAction, email, contact });
  // Field names are the keys sent to the form service. They follow the
  // site's language: an English site used to send "isim/telefon/mesaj".
  const isTurkish = (lang ?? "").toLowerCase().startsWith("tr");
  const field = isTurkish
    ? { name: "isim", phone: "telefon", message: "mesaj" }
    : { name: "name", phone: "phone", message: "message" };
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

        <div className={`grid gap-[var(--space-lg)]${target ? " md:grid-cols-2" : ""}`}>
          {/* Left: form */}
          {target ? (
            <form
              action={target.action}
              method="post"
              encType={target.mailto ? "text/plain" : undefined}
              className="flex flex-col gap-[var(--space)]"
            >
              <label className={label}>
                <span className="text-[color:var(--c-muted)]">
                  {formLabels?.name || bt(lang, "formName")}
                </span>
                <input className={input} type="text" name={field.name} autoComplete="name" required />
              </label>
              <label className={label}>
                <span className="text-[color:var(--c-muted)]">
                  {formLabels?.phone || bt(lang, "formPhone")}
                </span>
                <input className={input} type="tel" name={field.phone} autoComplete="tel" required />
              </label>
              {visibleExtraFields(extraFields, Object.values(field)).map((extra, i) => (
                <label key={extra.name + i} className={label}>
                  <span className="text-[color:var(--c-muted)]">{extra.label}</span>
                  {extra.type === "textarea" ? (
                    <textarea className={`${input} min-h-[96px]`} name={extra.name} rows={3} required={extra.required} />
                  ) : (
                    <input className={input} type={extra.type} name={extra.name} required={extra.required} />
                  )}
                </label>
              ))}
              <label className={label}>
                <span className="text-[color:var(--c-muted)]">
                  {formLabels?.message || bt(lang, "formMessage")}
                </span>
                <textarea className={`${input} min-h-[120px]`} name={field.message} rows={4} required />
              </label>
              {/* If the label was deleted, don't render a nameless button: use the
                  language's default. In the editor an editable element arrives instead
                  of text; it is rendered as is so it can be typed into even when empty. */}
              <button type="submit" className={`${btnPrimary} w-full sm:w-auto`}>
                {typeof submitLabel === "string" || submitLabel == null
                  ? submitLabel?.trim() || bt(lang, "formSend")
                  : submitLabel}
              </button>
            </form>
          ) : null}

          {/* Right: details + map */}
          <div className="flex flex-col gap-[var(--space-lg)]">
            <ul className="flex flex-col gap-[var(--space)] text-[length:var(--fs-body)] leading-[1.6] text-[color:var(--c-muted)]">
              {contact.phone ? (
                <li>
                  <a href={`tel:${contact.phone.replace(/\s/g, "")}`} className={navLink}>
                    {contact.phone}
                  </a>
                </li>
              ) : null}
              {contact.email ? (
                <li>
                  <a href={`mailto:${contact.email}`} className={navLink}>
                    {contact.email}
                  </a>
                </li>
              ) : null}
              {contact.address ? <li className="whitespace-pre-line">{contact.address}</li> : null}
              {contact.hours ? <li>{contact.hours}</li> : null}
            </ul>

            {mapEmbedUrl ? (
              <div className={frame}>
                <iframe
                  src={mapEmbedUrl}
                  title={bt(lang, "locationMap")}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="aspect-[4/3] w-full border-0"
                />
              </div>
            ) : null}
          </div>
        </div>
      </Reveal>
    </section>
  );
}

/**
 * Where the form goes: first the form URL, then the form's email, then the
 * contact email. If there is none, null — the form is not rendered. The
 * editor uses the same function for its "this form goes nowhere" warning.
 */
export function formTarget(p: {
  formAction?: unknown;
  email?: unknown;
  contact?: { email?: unknown } | null;
}): { action: string; mailto: boolean } | null {
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const path = text(p.formAction);
  if (path) return { action: path, mailto: false };
  const mail = text(p.email) || text(p.contact?.email);
  return mail ? { action: `mailto:${mail}`, mailto: true } : null;
}

const EXTRA_TYPES = ["text", "email", "tel", "date", "number", "textarea"] as const;
const ASCII: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" };

/** A key a form service accepts: plain lowercase letters, digits and dashes ("Number of guests" → "number-of-guests"). */
function formKey(text: string): string {
  return text
    .toLocaleLowerCase("tr")
    .replace(/[çğıöşü]/g, (c: string) => ASCII[c] ?? c)
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * The extra fields that can be rendered: a field needs a label. Its key is
 * `key` as typed (when it is letters, digits, "_", "." and "-") or else
 * the label, as a form key. Two fields never send the same
 * key: a repeated one, or one taken by the fixed fields (`reserved`), gets
 * "-2", "-3"… A label with no Latin letters or digits falls back to "field".
 */
export function visibleExtraFields(
  fields: unknown,
  reserved: readonly string[] = [],
): {
  label: string;
  name: string;
  type: (typeof EXTRA_TYPES)[number];
  required: boolean;
}[] {
  if (!Array.isArray(fields)) return [];
  const taken = new Set(reserved.map((k) => k.toLowerCase()));
  return fields.flatMap((f) => {
    const labelText = typeof f?.label === "string" ? f.label.trim() : "";
    if (!labelText) return [];
    // A key typed by hand is sent as typed when a form service could read it
    // that way ("_replyto", "firstName"); otherwise it is made into one.
    // A key that starts with "_" is a control field for many form services
    // ("_gotcha" drops the message, "_next" redirects): only the two that
    // carry the visitor's data pass as typed.
    const typed = typeof f?.key === "string" ? f.key.trim() : "";
    const asTyped = /^[A-Za-z0-9.-][A-Za-z0-9_.-]{0,59}$/.test(typed) || typed === "_replyto" || typed === "_subject";
    const base = (asTyped ? typed : formKey(typed)) || formKey(labelText) || "field";
    // Keys are compared without case: "Name" next to the fixed "name" would
    // send the same field twice to a service that ignores case.
    let name = base;
    for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${base}-${n}`;
    taken.add(name.toLowerCase());
    const type = (EXTRA_TYPES as readonly string[]).includes(f?.type) ? f.type : "text";
    return [{ label: labelText, name, type, required: f?.required === true }];
  });
}
