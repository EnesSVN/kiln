import { alan, type AlanKey } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import {
  ORANLAR,
  boyutla,
  oranaGetir,
  pikselKutu,
  tamamiMi,
  tasi,
  TAMAMI,
  type Kose,
  type Kutu,
  type Olcu,
} from "./kirpma";

/**
 * Kırpma penceresi: görselin üstünde taşınıp köşelerinden boyutlandırılan
 * bir çerçeve, biçim düğmeleri (serbest, kare, 4:3…), Kırp ve Vazgeç.
 *
 * Fareyle de klavyeyle de kullanılabiliyor: çerçeve odaktayken ok tuşları
 * taşıyor, köşe tutamağı odaktayken boyutlandırıyor. Esc kapatıyor.
 *
 * ZIP'e GİTMEZ (puck/ studio'ya ait).
 */

const dugme =
  "rounded border border-[#c3c8ce] bg-white px-2 py-1 text-[12px] text-[#181818] hover:border-[#181818] disabled:opacity-50";

const KOSELER: { kose: Kose; ad: AlanKey; yer: string; imlec: string }[] = [
  { kose: "nw", ad: "imgCropTopLeft", yer: "-left-1.5 -top-1.5", imlec: "cursor-nwse-resize" },
  { kose: "ne", ad: "imgCropTopRight", yer: "-right-1.5 -top-1.5", imlec: "cursor-nesw-resize" },
  { kose: "sw", ad: "imgCropBottomLeft", yer: "-bottom-1.5 -left-1.5", imlec: "cursor-nesw-resize" },
  { kose: "se", ad: "imgCropBottomRight", yer: "-bottom-1.5 -right-1.5", imlec: "cursor-nwse-resize" },
];

type Surukleme = { kip: "tasi" | Kose; x: number; y: number; kutu: Kutu };

export function KirpmaPenceresi({
  src,
  mesgul,
  onApply,
  onCancel,
}: {
  src: string;
  /** Kırpma sürerken düğmeler kilitli. */
  mesgul?: boolean;
  onApply: (kutu: Kutu) => void;
  onCancel: () => void;
}) {
  const lang = useLang();
  const baslikId = useId();
  const [kutu, setKutu] = useState<Kutu>({ ...TAMAMI });
  const [oran, setOran] = useState<number | null>(null);
  // Görsel yüklenene kadar 1x1 varsayılıyor; oranlı biçimler o zaman doğru hesaplanıyor.
  const [olcu, setOlcu] = useState<Olcu>({ w: 1, h: 1 });
  const alanRef = useRef<HTMLDivElement>(null);
  const surukle = useRef<Surukleme | null>(null);
  const kutuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    kutuRef.current?.focus();
  }, []);

  const kesir = (e: PointerEvent) => {
    const r = alanRef.current?.getBoundingClientRect();
    const s = surukle.current;
    if (!r || !s || !r.width || !r.height) return null;
    return { dx: (e.clientX - s.x) / r.width, dy: (e.clientY - s.y) / r.height, s };
  };

  const basla = (kip: Surukleme["kip"]) => (e: PointerEvent<HTMLElement>) => {
    if (mesgul) return;
    e.preventDefault();
    e.stopPropagation();
    surukle.current = { kip, x: e.clientX, y: e.clientY, kutu };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const hareket = (e: PointerEvent<HTMLElement>) => {
    const d = kesir(e);
    if (!d) return;
    setKutu(
      d.s.kip === "tasi"
        ? tasi(d.s.kutu, d.dx, d.dy)
        : boyutla(d.s.kutu, d.s.kip, d.dx, d.dy, oran, olcu),
    );
  };

  const birak = () => {
    surukle.current = null;
  };

  const okTusu = (kip: "tasi" | Kose) => (e: KeyboardEvent<HTMLElement>) => {
    const adim = e.shiftKey ? 0.1 : 0.01;
    const yon: Record<string, [number, number]> = {
      ArrowLeft: [-adim, 0],
      ArrowRight: [adim, 0],
      ArrowUp: [0, -adim],
      ArrowDown: [0, adim],
    };
    const d = yon[e.key];
    if (!d) return;
    e.preventDefault();
    e.stopPropagation();
    setKutu((k) => (kip === "tasi" ? tasi(k, d[0], d[1]) : boyutla(k, kip, d[0], d[1], oran, olcu)));
  };

  const oranSec = (yeni: number | null) => {
    setOran(yeni);
    setKutu((k) => oranaGetir(k, yeni, olcu));
  };

  const piksel = pikselKutu(kutu, olcu);
  const yuzde = (n: number) => `${n * 100}%`;

  /*
    Pencere document.body'ye taşınıyor: alan bir <label> içinde duruyor ve
    yan panelin kendi kaydırma kabı var. İçeride kalınca tıklamalar etikete
    gidiyor, fixed konum da panele hapsoluyordu.
  */
  return createPortal(
    <div
      className="fixed inset-0 z-[1000] grid place-items-center bg-black/60 p-4"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !mesgul) {
          e.stopPropagation();
          onCancel();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={baslikId}
        className="flex max-h-full w-full max-w-[720px] flex-col gap-3 overflow-auto rounded-lg bg-white p-4 text-[13px] text-[#181818] shadow-xl"
      >
        <h2 id={baslikId} className="text-[15px] font-semibold">
          {alan(lang, "imgCropTitle")}
        </h2>
        <p className="text-[12px] text-[#5c6672]">{alan(lang, "imgCropHint")}</p>

        <div className="flex flex-wrap items-center gap-1" role="group" aria-label={alan(lang, "imgCropShape")}>
          <span className="mr-1 text-[12px] font-medium text-[#5c6672]">{alan(lang, "imgCropShape")}</span>
          {ORANLAR.map((o) => (
            <button
              key={o.ad}
              type="button"
              className={`${dugme} ${oran === o.oran ? "border-[#181818] bg-[#f2f4f6]" : ""}`}
              aria-pressed={oran === o.oran}
              disabled={mesgul}
              onClick={() => oranSec(o.oran)}
            >
              {o.ad === "free" ? alan(lang, "imgCropFree") : o.ad === "1:1" ? alan(lang, "imgCropSquare") : o.ad}
            </button>
          ))}
        </div>

        <div className="grid place-items-center rounded bg-[#1b1f23] p-3">
          <div ref={alanRef} className="relative inline-block max-w-full select-none overflow-hidden">
            {/* Studio içi önizleme — alt metni sitenin <img>'inde; burada dekoratif. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt=""
              draggable={false}
              className="block max-h-[55vh] max-w-full"
              onLoad={(e) => {
                const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
                if (w && h) setOlcu({ w, h });
              }}
            />
            <div
              ref={kutuRef}
              role="group"
              tabIndex={0}
              aria-label={`${alan(lang, "imgCropFrame")} · ${alan(lang, "imgCropSize", { w: piksel.sw, h: piksel.sh })}`}
              data-kirpma-cercevesi=""
              className="absolute cursor-move border-2 border-white outline-none shadow-[0_0_0_9999px_rgba(0,0,0,0.55)] focus-visible:border-[#4c9ffe]"
              style={{ left: yuzde(kutu.x), top: yuzde(kutu.y), width: yuzde(kutu.w), height: yuzde(kutu.h) }}
              onPointerDown={basla("tasi")}
              onPointerMove={hareket}
              onPointerUp={birak}
              onPointerCancel={birak}
              onKeyDown={okTusu("tasi")}
            >
              {KOSELER.map((k) => (
                <button
                  key={k.kose}
                  type="button"
                  aria-label={alan(lang, "imgCropCorner", { corner: alan(lang, k.ad) })}
                  className={`absolute h-3 w-3 rounded-sm border border-[#181818] bg-white ${k.yer} ${k.imlec}`}
                  onPointerDown={basla(k.kose)}
                  onPointerMove={hareket}
                  onPointerUp={birak}
                  onPointerCancel={birak}
                  onKeyDown={okTusu(k.kose)}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] text-[#5c6672]" aria-live="polite">
            {olcu.w > 1 ? alan(lang, "imgCropSize", { w: piksel.sw, h: piksel.sh }) : ""}
          </span>
          <span className="flex gap-2">
            <button type="button" className={dugme} disabled={mesgul} onClick={onCancel}>
              {alan(lang, "imgCropCancel")}
            </button>
            <button
              type="button"
              className="rounded bg-[#181818] px-3 py-1 text-[12px] font-medium text-white disabled:opacity-50"
              disabled={mesgul || tamamiMi(kutu)}
              onClick={() => onApply(kutu)}
            >
              {mesgul ? alan(lang, "imgCropping") : alan(lang, "imgCropApply")}
            </button>
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
