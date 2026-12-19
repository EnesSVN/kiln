import {
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

/**
 * Açılır menü. Gövdeye portal ile çiziliyor.
 *
 * Puck'ın üst çubuk kabuğu `overflow: auto`: menü çubuğun içinde
 * `absolute` durduğunda yalnızca ilk satırı görünüyordu, "+ Yeni site"
 * ve "Yeniden adlandır" çubuğun altında kalıyordu (1920 px'te bile).
 * Portal ve `position: fixed` ile menü hiçbir kabuğa hapsolmuyor; konum
 * tetiğin ekrandaki yerinden hesaplanıyor ve ekrandan taşmıyor.
 *
 * Klavye: oklar öğeler arasında geziyor, Home/End uçlara gidiyor, Esc
 * kapatıp odağı tetiğe veriyor, Tab menüyü kapatıyor.
 */
export function Menu({
  etiket,
  tetik,
  tetikSinifi,
  hizala = "sag",
  genislik = 260,
  baslik,
  children,
}: {
  /** Tetiğin erişilebilir adı. */
  etiket: string;
  /** Tetiğin içi (simge, metin). */
  tetik: ReactNode;
  tetikSinifi: string;
  hizala?: "sol" | "sag";
  genislik?: number;
  /** Tetiğin title'ı (fareyle üstüne gelince). */
  baslik?: string;
  children: (kapat: () => void) => ReactNode;
}) {
  const [acik, setAcik] = useState(false);
  const [konum, setKonum] = useState<{ top: number; left: number; maxH: number } | null>(null);
  const tetikRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const kapat = useCallback(() => setAcik(false), []);

  const yerlestir = useCallback(() => {
    const t = tetikRef.current?.getBoundingClientRect();
    if (!t) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = Math.min(genislik, vw - 16);
    let left = hizala === "sag" ? t.right - w : t.left;
    left = Math.max(8, Math.min(left, vw - w - 8));
    const top = t.bottom + 6;
    setKonum({ top, left, maxH: Math.max(160, vh - top - 12) });
  }, [genislik, hizala]);

  useLayoutEffect(() => {
    if (acik) yerlestir();
  }, [acik, yerlestir]);

  useEffect(() => {
    if (!acik) return;
    const yeniden = () => yerlestir();
    window.addEventListener("resize", yeniden);
    // Escape pencereden de dinleniyor: basılan öğe pasifleşince (geri alınacak
    // adım kalmayınca) odak menüden düşüyor, menünün kendi dinleyicisi susuyordu.
    const kacis = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      kapat();
      tetikRef.current?.focus();
    };
    window.addEventListener("keydown", kacis);
    // Odak ilk öğede: klavyeyle açan kişi nerede olduğunu bilsin.
    const t = setTimeout(() => {
      menuRef.current?.querySelector<HTMLElement>("[role^='menuitem']:not(:disabled), button:not(:disabled)")?.focus();
    }, 0);
    return () => {
      window.removeEventListener("resize", yeniden);
      window.removeEventListener("keydown", kacis);
      clearTimeout(t);
    };
  }, [acik, yerlestir, kapat]);

  const tusla = (e: KeyboardEvent<HTMLDivElement>) => {
    const ogeler = [
      ...(menuRef.current?.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], select") ?? []),
    ];
    const i = ogeler.indexOf(document.activeElement as HTMLElement);
    const git = (j: number) => {
      e.preventDefault();
      ogeler[(j + ogeler.length) % ogeler.length]?.focus();
    };
    if (e.key === "ArrowDown") git(i + 1);
    else if (e.key === "ArrowUp") git(i < 0 ? -1 : i - 1);
    else if (e.key === "Home") git(0);
    else if (e.key === "End") git(-1);
    else if (e.key === "Tab") kapat();
  };

  return (
    <>
      <button
        ref={tetikRef}
        type="button"
        className={tetikSinifi}
        aria-haspopup="menu"
        aria-expanded={acik}
        aria-label={etiket}
        title={baslik ?? etiket}
        onClick={() => setAcik((v) => !v)}
      >
        {tetik}
      </button>
      {acik && konum && typeof document !== "undefined"
        ? createPortal(
            <>
              {/* Dışarı tıklayınca kapansın. */}
              <div className="fixed inset-0 z-[1000]" onClick={kapat} aria-hidden="true" />
              <div
                ref={menuRef}
                role="menu"
                aria-label={etiket}
                onKeyDown={tusla}
                className="kiln-menu-kutu fixed z-[1001] overflow-y-auto rounded-xl border border-[#e4e4e7] bg-white p-1.5 text-[13px] text-[#18181b] shadow-[0_12px_32px_-8px_rgba(24,24,27,0.25),0_2px_6px_rgba(24,24,27,0.06)]"
                style={{ top: konum.top, left: konum.left, width: Math.min(genislik, window.innerWidth - 16), maxHeight: konum.maxH }}
              >
                {children(kapat)}
              </div>
            </>,
            document.body,
          )
        : null}
    </>
  );
}

/** Menü satırı: simge + metin (+ sağda ipucu). */
export function MenuOgesi({
  simge,
  children,
  ipucu,
  onClick,
  tehlikeli,
  secili,
  disabled,
  rol = "menuitem",
}: {
  simge?: ReactNode;
  children: ReactNode;
  ipucu?: ReactNode;
  onClick: () => void;
  tehlikeli?: boolean;
  secili?: boolean;
  disabled?: boolean;
  rol?: "menuitem" | "menuitemradio";
}) {
  return (
    <button
      type="button"
      role={rol}
      aria-checked={rol === "menuitemradio" ? Boolean(secili) : undefined}
      disabled={disabled}
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left outline-none transition-colors disabled:opacity-40 ${
        tehlikeli
          ? "text-[#b42318] hover:bg-[#fef3f2] focus-visible:bg-[#fef3f2]"
          : "hover:bg-[#f4f4f5] focus-visible:bg-[#f4f4f5]"
      } ${secili ? "font-semibold" : ""}`}
    >
      {simge ? <span className={`shrink-0 ${tehlikeli ? "" : "text-[#71717a]"}`}>{simge}</span> : null}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {ipucu ? (
        <span aria-hidden="true" className="shrink-0 text-[12px] text-[#a1a1aa]">
          {ipucu}
        </span>
      ) : null}
    </button>
  );
}

export function MenuAyrac() {
  return <div role="separator" className="my-1.5 h-px bg-[#f0f0f2]" />;
}

export function MenuBaslik({ children }: { children: ReactNode }) {
  return (
    <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#a1a1aa]">
      {children}
    </p>
  );
}
