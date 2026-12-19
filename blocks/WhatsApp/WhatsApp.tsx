import { bt } from "@/lib/block-text";
import { Reveal } from "@/lib/Reveal";
import type { Animation } from "@/lib/types";

export type WhatsAppProps = {
  /** Number with country code: "+90 532 000 00 00". Spaces and symbols are removed. */
  number: string;
  /** Message waiting in the text box when the chat opens. The visitor can change it. */
  prefill?: string;
  /** Text shown next to the icon on the button. When empty, only the icon shows. */
  label?: string;
  /** Which bottom corner of the screen it sits in. */
  position?: "right" | "left";
  animation?: Animation;
  /** The site's language; Render passes it. For fixed strings. */
  lang?: string;
};

/**
 * wa.me address or null. The number must be written with the country code:
 * wa.me does not understand the local form ("0532 …"), and the chat would open
 * to the wrong number. A leading 00 counts as the international prefix and is
 * dropped; if the rest starts with 0 or is not 8-15 digits, the number is
 * invalid and no button appears. The editor warns using the same function.
 */
export function whatsappUrl(number: unknown, prefill?: unknown): string | null {
  const figureClass = String(typeof number === "string" ? number : "")
    .replace(/\D/g, "")
    .replace(/^00/, "");
  if (!/^[1-9]\d{7,14}$/.test(figureClass)) return null;
  const message = typeof prefill === "string" ? prefill.trim() : "";
  return `https://wa.me/${figureClass}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}

/**
 * WhatsApp button — a chat link fixed in a bottom corner of the screen.
 * No JavaScript: a link that opens WhatsApp on the visitor's device.
 *
 * The box that fixes the position is OUTSIDE <Reveal>. Reveal carries a
 * transform during the animation; a position:fixed element inside an ancestor
 * with a transform is positioned relative to that ancestor, not the screen
 * (see lib/MobileMenu.tsx).
 *
 * The color is the theme's accent color, not WhatsApp green (rule 2). The icon
 * is not the brand's logo either, just a plain speech bubble.
 */
export function WhatsApp({ number, prefill, label, position = "right", animation, lang }: WhatsAppProps) {
  const path = whatsappUrl(number, prefill);
  // No button for an invalid number; an empty fragment (Puck expects an element from render).
  if (!path) return <></>;
  // In the editor canvas the text arrives as a React element so it can be edited in place.
  const text = typeof label === "string" || label == null ? label?.trim() : label;
  return (
    <div
      className={`fixed bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 print:hidden ${position === "left" ? "left-4" : "right-4"}`}
    >
      <Reveal anim={animation}>
        <a
          href={path}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={text || bt(lang, "whatsappChat")}
          className="inline-flex min-h-[56px] min-w-[56px] items-center justify-center gap-2 rounded-full bg-[var(--c-primary)] px-4 text-[length:var(--fs-body)] font-medium text-[color:var(--c-primary-fg)] shadow-[0_6px_20px_color-mix(in_srgb,var(--c-fg)_22%,transparent)] transition-opacity hover:opacity-90"
        >
          <svg
            className="h-6 w-6 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 3.5a8.5 8.5 0 0 0-7.4 12.7L3.5 20.5l4.4-1.1A8.5 8.5 0 1 0 12 3.5Z" />
            <path d="M8.5 10.5h7M8.5 13.5h4.5" strokeLinecap="round" />
          </svg>
          {text ? <span className="hidden sm:inline">{text}</span> : null}
        </a>
      </Reveal>
    </div>
  );
}
