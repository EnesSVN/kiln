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
  label,
  trigger,
  triggerClassName,
  align = "right",
  width = 260,
  title,
  children,
}: {
  /** Tetiğin erişilebilir adı. */
  label: string;
  /** Tetiğin içi (simge, metin). */
  trigger: ReactNode;
  triggerClassName: string;
  align?: "left" | "right";
  width?: number;
  /** Tetiğin title'ı (fareyle üstüne gelince). */
  title?: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number; maxH: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setOpen(false), []);

  const place = useCallback(() => {
    const t = triggerRef.current?.getBoundingClientRect();
    if (!t) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = Math.min(width, vw - 16);
    let left = align === "right" ? t.right - w : t.left;
    left = Math.max(8, Math.min(left, vw - w - 8));
    const top = t.bottom + 6;
    setPosition({ top, left, maxH: Math.max(160, vh - top - 12) });
  }, [width, align]);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const retry = () => place();
    window.addEventListener("resize", retry);
    // Escape pencereden de dinleniyor: basılan öğe pasifleşince (geri alınacak
    // adım kalmayınca) odak menüden düşüyor, menünün kendi dinleyicisi susuyordu.
    const escape = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      close();
      triggerRef.current?.focus();
    };
    window.addEventListener("keydown", escape);
    // Odak ilk öğede: klavyeyle açan kişi nerede olduğunu bilsin.
    const t = setTimeout(() => {
      menuRef.current?.querySelector<HTMLElement>("[role^='menuitem']:not(:disabled), button:not(:disabled)")?.focus();
    }, 0);
    return () => {
      window.removeEventListener("resize", retry);
      window.removeEventListener("keydown", escape);
      clearTimeout(t);
    };
  }, [open, place, close]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = [
      ...(menuRef.current?.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], select") ?? []),
    ];
    const i = items.indexOf(document.activeElement as HTMLElement);
    const goTo = (j: number) => {
      e.preventDefault();
      items[(j + items.length) % items.length]?.focus();
    };
    if (e.key === "ArrowDown") goTo(i + 1);
    else if (e.key === "ArrowUp") goTo(i < 0 ? -1 : i - 1);
    else if (e.key === "Home") goTo(0);
    else if (e.key === "End") goTo(-1);
    else if (e.key === "Tab") close();
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={triggerClassName}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={title ?? label}
        onClick={() => setOpen((v) => !v)}
      >
        {trigger}
      </button>
      {open && position && typeof document !== "undefined"
        ? createPortal(
            <>
              {/* Dışarı tıklayınca kapansın. */}
              <div className="fixed inset-0 z-[1000]" onClick={close} aria-hidden="true" />
              <div
                ref={menuRef}
                role="menu"
                aria-label={label}
                onKeyDown={onKeyDown}
                className="kiln-menu-box fixed z-[1001] overflow-y-auto rounded-xl border border-[#e4e4e7] bg-white p-1.5 text-[13px] text-[#18181b] shadow-[0_12px_32px_-8px_rgba(24,24,27,0.25),0_2px_6px_rgba(24,24,27,0.06)]"
                style={{ top: position.top, left: position.left, width: Math.min(width, window.innerWidth - 16), maxHeight: position.maxH }}
              >
                {children(close)}
              </div>
            </>,
            document.body,
          )
        : null}
    </>
  );
}

/** Menü satırı: simge + metin (+ sağda ipucu). */
export function MenuItem({
  icon,
  children,
  hint,
  onClick,
  danger,
  selected,
  disabled,
  role = "menuitem",
}: {
  icon?: ReactNode;
  children: ReactNode;
  hint?: ReactNode;
  onClick: () => void;
  danger?: boolean;
  selected?: boolean;
  disabled?: boolean;
  role?: "menuitem" | "menuitemradio";
}) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={role === "menuitemradio" ? Boolean(selected) : undefined}
      disabled={disabled}
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left outline-none transition-colors disabled:opacity-40 ${
        danger
          ? "text-[#b42318] hover:bg-[#fef3f2] focus-visible:bg-[#fef3f2]"
          : "hover:bg-[#f4f4f5] focus-visible:bg-[#f4f4f5]"
      } ${selected ? "font-semibold" : ""}`}
    >
      {icon ? <span className={`shrink-0 ${danger ? "" : "text-[#71717a]"}`}>{icon}</span> : null}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {hint ? (
        <span aria-hidden="true" className="shrink-0 text-[12px] text-[#a1a1aa]">
          {hint}
        </span>
      ) : null}
    </button>
  );
}

export function MenuSeparator() {
  return <div role="separator" className="my-1.5 h-px bg-[#f0f0f2]" />;
}

export function MenuHeading({ children }: { children: ReactNode }) {
  return (
    <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#a1a1aa]">
      {children}
    </p>
  );
}
