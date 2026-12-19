import { fieldText, type FieldKey } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import {
  RATIOS,
  resizeBox,
  fitToRatio,
  pixelBox,
  isFull,
  isRename,
  FULL,
  type Corner,
  type Box,
  type Size,
} from "./crop";

/**
 * Crop dialog: a frame over the image that is moved and resized from its
 * corners, ratio buttons (free, square, 4:3…), Crop and Cancel.
 *
 * Works with both mouse and keyboard: with the frame focused the arrow
 * keys move it, with a corner handle focused they resize. Esc closes.
 *
 * DOES NOT GO INTO THE ZIP (puck/ belongs to the studio).
 */

const button =
  "rounded border border-[#c3c8ce] bg-white px-2 py-1 text-[12px] text-[#181818] hover:border-[#181818] disabled:opacity-50";

const RADII: { radius: Corner; name: FieldKey; locale: string; cursor: string }[] = [
  { radius: "nw", name: "imgCropTopLeft", locale: "-left-1.5 -top-1.5", cursor: "cursor-nwse-resize" },
  { radius: "ne", name: "imgCropTopRight", locale: "-right-1.5 -top-1.5", cursor: "cursor-nesw-resize" },
  { radius: "sw", name: "imgCropBottomLeft", locale: "-bottom-1.5 -left-1.5", cursor: "cursor-nesw-resize" },
  { radius: "se", name: "imgCropBottomRight", locale: "-bottom-1.5 -right-1.5", cursor: "cursor-nwse-resize" },
];

type Drag = { mode: "isRename" | Corner; x: number; y: number; box: Box };

export function CropDialog({
  src,
  busy,
  onApply,
  onCancel,
}: {
  src: string;
  /** The buttons are locked while cropping runs. */
  busy?: boolean;
  onApply: (box: Box) => void;
  onCancel: () => void;
}) {
  const lang = useLang();
  const titleId = useId();
  const [box, setBox] = useState<Box>({ ...FULL });
  const [aspectRatio, setAspectRatio] = useState<number | null>(null);
  // 1x1 is assumed until the image loads; the ratio presets are computed correctly then.
  const [size, setSize] = useState<Size>({ w: 1, h: 1 });
  const areaRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    boxRef.current?.focus();
  }, []);

  const fraction = (e: PointerEvent) => {
    const r = areaRef.current?.getBoundingClientRect();
    const s = drag.current;
    if (!r || !s || !r.width || !r.height) return null;
    return { dx: (e.clientX - s.x) / r.width, dy: (e.clientY - s.y) / r.height, s };
  };

  const begin = (mode: Drag["mode"]) => (e: PointerEvent<HTMLElement>) => {
    if (busy) return;
    e.preventDefault();
    e.stopPropagation();
    drag.current = { mode, x: e.clientX, y: e.clientY, box };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const move = (e: PointerEvent<HTMLElement>) => {
    const d = fraction(e);
    if (!d) return;
    setBox(
      d.s.mode === "isRename"
        ? isRename(d.s.box, d.dx, d.dy)
        : resizeBox(d.s.box, d.s.mode, d.dx, d.dy, aspectRatio, size),
    );
  };

  const release = () => {
    drag.current = null;
  };

  const arrowKey = (mode: "isRename" | Corner) => (e: KeyboardEvent<HTMLElement>) => {
    const step = e.shiftKey ? 0.1 : 0.01;
    const direction: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const d = direction[e.key];
    if (!d) return;
    e.preventDefault();
    e.stopPropagation();
    setBox((k) => (mode === "isRename" ? isRename(k, d[0], d[1]) : resizeBox(k, mode, d[0], d[1], aspectRatio, size)));
  };

  const selectRatio = (updated: number | null) => {
    setAspectRatio(updated);
    setBox((k) => fitToRatio(k, updated, size));
  };

  const pixels = pixelBox(box, size);
  const percent = (n: number) => `${n * 100}%`;

  /*
    The dialog is moved to document.body: the field sits inside a <label>
    and the side panel has its own scroll container. Inside, clicks went to
    the label, and the fixed position was trapped in the panel.
  */
  return createPortal(
    <div
      className="fixed inset-0 z-[1000] grid place-items-center bg-black/60 p-4"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !busy) {
          e.stopPropagation();
          onCancel();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-full w-full max-w-[720px] flex-col gap-3 overflow-auto rounded-lg bg-white p-4 text-[13px] text-[#181818] shadow-xl"
      >
        <h2 id={titleId} className="text-[15px] font-semibold">
          {fieldText(lang, "imgCropTitle")}
        </h2>
        <p className="text-[12px] text-[#5c6672]">{fieldText(lang, "imgCropHint")}</p>

        <div className="flex flex-wrap items-center gap-1" role="group" aria-label={fieldText(lang, "imgCropShape")}>
          <span className="mr-1 text-[12px] font-medium text-[#5c6672]">{fieldText(lang, "imgCropShape")}</span>
          {RATIOS.map((o) => (
            <button
              key={o.name}
              type="button"
              className={`${button} ${aspectRatio === o.aspectRatio ? "border-[#181818] bg-[#f2f4f6]" : ""}`}
              aria-pressed={aspectRatio === o.aspectRatio}
              disabled={busy}
              onClick={() => selectRatio(o.aspectRatio)}
            >
              {o.name === "free" ? fieldText(lang, "imgCropFree") : o.name === "1:1" ? fieldText(lang, "imgCropSquare") : o.name}
            </button>
          ))}
        </div>

        <div className="grid place-items-center rounded bg-[#1b1f23] p-3">
          <div ref={areaRef} className="relative inline-block max-w-full select-none overflow-hidden">
            {/* Studio preview — the alt text is on the site's <img>; decorative here. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt=""
              draggable={false}
              className="block max-h-[55vh] max-w-full"
              onLoad={(e) => {
                const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
                if (w && h) setSize({ w, h });
              }}
            />
            <div
              ref={boxRef}
              role="group"
              tabIndex={0}
              aria-label={`${fieldText(lang, "imgCropFrame")} · ${fieldText(lang, "imgCropSize", { w: pixels.sw, h: pixels.sh })}`}
              data-crop-frame=""
              className="absolute cursor-move border-2 border-white outline-none shadow-[0_0_0_9999px_rgba(0,0,0,0.55)] focus-visible:border-[#4c9ffe]"
              style={{ left: percent(box.x), top: percent(box.y), width: percent(box.w), height: percent(box.h) }}
              onPointerDown={begin("isRename")}
              onPointerMove={move}
              onPointerUp={release}
              onPointerCancel={release}
              onKeyDown={arrowKey("isRename")}
            >
              {RADII.map((k) => (
                <button
                  key={k.radius}
                  type="button"
                  aria-label={fieldText(lang, "imgCropCorner", { corner: fieldText(lang, k.name) })}
                  className={`absolute h-3 w-3 rounded-sm border border-[#181818] bg-white ${k.locale} ${k.cursor}`}
                  onPointerDown={begin(k.radius)}
                  onPointerMove={move}
                  onPointerUp={release}
                  onPointerCancel={release}
                  onKeyDown={arrowKey(k.radius)}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] text-[#5c6672]" aria-live="polite">
            {size.w > 1 ? fieldText(lang, "imgCropSize", { w: pixels.sw, h: pixels.sh }) : ""}
          </span>
          <span className="flex gap-2">
            <button type="button" className={button} disabled={busy} onClick={onCancel}>
              {fieldText(lang, "imgCropCancel")}
            </button>
            <button
              type="button"
              className="rounded bg-[#181818] px-3 py-1 text-[12px] font-medium text-white disabled:opacity-50"
              disabled={busy || isFull(box)}
              onClick={() => onApply(box)}
            >
              {busy ? fieldText(lang, "imgCropping") : fieldText(lang, "imgCropApply")}
            </button>
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
