import { bt } from "@/lib/block-text";
import { Reveal } from "@/lib/Reveal";
import type { Animation } from "@/lib/types";

export type WhatsAppProps = {
  /** Ülke koduyla numara: "+90 532 000 00 00". Boşluk ve işaretler atılır. */
  number: string;
  /** Sohbet açılınca yazı kutusunda hazır duran mesaj. Ziyaretçi değiştirebilir. */
  prefill?: string;
  /** Düğmede simgenin yanında görünen yazı. Boşsa yalnızca simge görünür. */
  label?: string;
  /** Ekranın hangi alt köşesinde dursun. */
  position?: "right" | "left";
  animation?: Animation;
  /** Sitenin dili; Render veriyor. Sabit metinler için. */
  lang?: string;
};

/**
 * wa.me adresi ya da null. Numara ülke koduyla yazılmalı: wa.me yerel
 * biçimi ("0532 …") tanımıyor, sohbet yanlış numaraya açılır. Baştaki 00
 * uluslararası önek sayılıp atılıyor; kalan 0 ile başlıyorsa ya da 8-15
 * hane değilse numara geçersiz ve düğme çıkmaz. Editör de aynı işlevle uyarıyor.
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
 * WhatsApp düğmesi — ekranın alt köşesinde sabit duran sohbet bağlantısı.
 * JavaScript yok: bir bağlantı, WhatsApp'ı ziyaretçinin cihazında açıyor.
 *
 * Konum sabitleyen kutu <Reveal>'ın DIŞINDA. Reveal animasyon boyunca
 * transform taşıyor; position:fixed bir eleman transform'lu bir atanın
 * içindeyse ekrana değil o ataya göre konumlanıyor (bkz. lib/MobileMenu.tsx).
 *
 * Renk WhatsApp yeşili değil, temanın vurgu rengi (kural 2). Simge de
 * markanın logosu değil, sade bir konuşma balonu.
 */
export function WhatsApp({ number, prefill, label, position = "right", animation, lang }: WhatsAppProps) {
  const path = whatsappUrl(number, prefill);
  // Geçersiz numarada düğme yok; boş parça (Puck çizimden eleman bekliyor).
  if (!path) return <></>;
  // Editör tuvalinde yazı, yerinde düzenlensin diye React elemanı geliyor.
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
