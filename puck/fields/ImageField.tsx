import { FieldLabel } from "@puckeditor/core";
import { fieldText } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { useId, useRef, useState } from "react";
import { storeImage } from "@/lib/image-store";
import type { Image } from "@/lib/types";
import { focusPosition } from "@/lib/Media";
import {
  ImageError,
  dataUriSize,
  imageFromFile,
  isEmbedded,
  firstImageFile,
  humanSize,
  croppedImage,
} from "./image-io";
import { isCroppable, type Box } from "./crop";
import { CropDialog } from "./CropDialog";

/**
 * Image field: pick a file / drag and drop / paste an address — all three
 * in one, with a preview and the alt text.
 *
 * The alt text is NOT a separate field: rule 7 makes alt required, and
 * with a separate field users changed the image and left the old alt text.
 * With both in the same box, the "description of this image" relation is
 * visible.
 *
 * DOES NOT GO INTO THE ZIP (puck/ belongs to the studio).
 */

const control =
  "w-full rounded border border-[#c3c8ce] bg-white px-2 py-1.5 text-[13px] text-[#181818] outline-none focus:border-[#181818]";
const hint = "mt-1 text-[11px] leading-snug text-[#8b949e]";
const button =
  "rounded border border-[#c3c8ce] bg-white px-2 py-1 text-[12px] text-[#181818] hover:border-[#181818] disabled:opacity-50";

const EMPTY: Image = { src: "", alt: "" };

function Preview({ src, focus }: { src: string; focus?: Image["focus"] }) {
  const lang = useLang();
  if (!src) {
    return (
      <div className="grid h-14 w-[88px] shrink-0 place-items-center rounded border border-dashed border-[#c3c8ce] bg-[#f7f8f9] text-[10px] text-[#8b949e]">
        {fieldText(lang, "imgNone")}
      </div>
    );
  }
  return (
    // Studio preview — rule 7's alt requirement belongs to the rendered site;
    // this copy is decorative, alt="" on purpose.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      className="h-14 w-[88px] shrink-0 rounded border border-[#e4e8ec] bg-white object-cover"
      style={{ objectPosition: focusPosition(focus) }}
    />
  );
}

/**
 * Focal point picker: the whole image is shown and the clicked spot
 * becomes the focus. When the block trims the image to its own shape
 * (object-cover), that part stays in view. It can be moved with the
 * keyboard too; Centre removes the focus.
 */
function FocusPicker({
  image,
  onChange,
  readOnly,
}: {
  image: Image;
  onChange: (v: Image) => void;
  readOnly?: boolean;
}) {
  const lang = useLang();
  const x = image.focus?.x ?? 50;
  const y = image.focus?.y ?? 50;
  const clampPercent = (n: number) => Math.round(Math.min(100, Math.max(0, n)));
  const adjust = (nx: number, ny: number) => {
    const fx = clampPercent(nx);
    const fy = clampPercent(ny);
    const { focus: _oldFocus, ...back } = image;
    // Centre means no focus: no unnecessary field is written to the record.
    onChange(fx === 50 && fy === 50 ? back : { ...back, focus: { x: fx, y: fy } });
  };

  return (
    <div className="mt-2">
      <p className={hint}>{fieldText(lang, "imgFocusHint")}</p>
      <div className="mt-1 flex items-start gap-2">
        <button
          type="button"
          disabled={readOnly}
          aria-label={fieldText(lang, "imgFocusArea", { x, y })}
          data-focus-area=""
          className="relative inline-block max-w-[200px] cursor-crosshair overflow-hidden rounded border border-[#e4e8ec] p-0 outline-none focus-visible:border-[#181818]"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            if (!r.width || !r.height) return;
            adjust(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100);
          }}
          onKeyDown={(e) => {
            const step = e.shiftKey ? 10 : 2;
            const direction: Record<string, [number, number]> = {
              ArrowLeft: [-step, 0],
              ArrowRight: [step, 0],
              ArrowUp: [0, -step],
              ArrowDown: [0, step],
            };
            const d = direction[e.key];
            if (!d) return;
            e.preventDefault();
            adjust(x + d[0], y + d[1]);
          }}
        >
          {/* Studio preview — decorative, alt="" on purpose. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image.src} alt="" draggable={false} className="block max-h-[140px] max-w-full" />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#181818]/60 shadow"
            style={{ left: `${x}%`, top: `${y}%` }}
          />
        </button>
        {image.focus && (
          <button type="button" className={button} disabled={readOnly} onClick={() => adjust(50, 50)}>
            {fieldText(lang, "imgFocusReset")}
          </button>
        )}
      </div>
    </div>
  );
}

export function ImagePicker({
  value,
  onChange,
  readOnly,
  altFromName,
}: {
  value: Image | undefined;
  onChange: (v: Image) => void;
  readOnly?: boolean;
  /**
   * The block reads a name (the logo text, the person's name) as the alt
   * when it is empty, so an empty alt only gets a soft hint, not the
   * "cannot be downloaded" warning.
   */
  altFromName?: boolean;
}) {
  const lang = useLang();
  const image = value ?? EMPTY;
  const [hovering, setHovering] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cropState, setCropState] = useState<"open" | "suruyor" | null>(null);
  const [focusOpen, setFocusOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const altRef = useRef<HTMLInputElement>(null);
  const fieldId = useId();

  const load = async (file: File | null) => {
    if (!file || readOnly) return;
    setError(null);
    setLoading(true);
    try {
      const { src, sources } = await imageFromFile(file);
      // First write to the browser's image store (IndexedDB): so the record goes
      // to localStorage with a short reference instead of a data URI. If it
      // cannot be written, no problem: the image stays embedded in the record
      // (lib/image-store.ts).
      await Promise.all([src, ...(sources ?? []).map((s) => s.src)].map(storeImage));
      /*
        A new image = a NEW and EMPTY alt text.

        The old one used to be kept: when another photo was uploaded in place
        of the shutter photo, its alt text ("Yarı açık otomatik çelik kepenk…")
        stayed as it was. Later it was filled with the file name; "IMG_2041" is
        not empty, so the alt text check on download (rule 7) never kicked in
        and screen readers read a meaningless name. A wrong alt is worse than
        an empty one: an empty one warns in the editor and stops the download.
        The cursor goes to the alt text box so the user types it right away.
      */
      onChange({ src, alt: "", ...(sources ? { sources } : {}) });
      setTimeout(() => altRef.current?.focus(), 0);
    } catch (err) {
      setError(
        err instanceof ImageError
          ? fieldText(lang, err.key, err.data)
          : fieldText(lang, "imgDecodeFail"),
      );
    } finally {
      setLoading(false);
    }
  };

  const crop = async (box: Box) => {
    if (readOnly) return;
    setError(null);
    setCropState("suruyor");
    try {
      const { src, sources } = await croppedImage(image.src, box);
      await Promise.all([src, ...(sources ?? []).map((s) => s.src)].map(storeImage));
      // The alt text stays (same subject). The focus was for the old frame: it goes.
      const { focus: _oldFocus, sources: _oldSources, ...back } = image;
      onChange({ ...back, src, ...(sources ? { sources } : {}) });
      setCropState(null);
    } catch (err) {
      setError(
        err instanceof ImageError
          ? fieldText(lang, err.key, err.data)
          : fieldText(lang, "imgDecodeFail"),
      );
      setCropState(null);
    }
  };

  const embedded = isEmbedded(image.src);
  const altMissing = Boolean(image.src.trim()) && !image.alt.trim();
  const altLooksLikeFileName = Boolean(image.src.trim()) && looksLikeFileName(image.alt);

  return (
    <div
      onDragOver={(e) => {
        if (readOnly) return;
        e.preventDefault();
        setHovering(true);
      }}
      onDragLeave={() => setHovering(false)}
      onDrop={(e) => {
        e.preventDefault();
        setHovering(false);
        void load(firstImageFile(e.dataTransfer));
      }}
      className={`rounded border p-2 ${
        hovering ? "border-[#181818] bg-[#f2f4f6]" : "border-[#e4e8ec] bg-white"
      }`}
    >
      <div className="flex items-start gap-2">
        <Preview src={image.src} focus={image.focus} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              className={button}
              disabled={readOnly || loading}
              onClick={() => fileRef.current?.click()}
            >
              {loading ? fieldText(lang, "imgUploading") : fieldText(lang, "imgPick")}
            </button>
            {image.src && (
              <button
                type="button"
                className={button}
                disabled={readOnly}
                // The alt text goes too: an address typed later points to another image,
                // and the old description does not belong to it.
                onClick={() => onChange({ src: "", alt: "" })}
              >
                {fieldText(lang, "imgRemove")}
              </button>
            )}
            {isCroppable(image.src) && (
              <button
                type="button"
                className={button}
                disabled={readOnly || loading || cropState !== null}
                onClick={() => setCropState("open")}
              >
                {fieldText(lang, "imgCrop")}
              </button>
            )}
            {image.src.trim() && (
              <button
                type="button"
                className={button}
                disabled={readOnly}
                aria-expanded={focusOpen}
                onClick={() => setFocusOpen((a) => !a)}
              >
                {fieldText(lang, "imgFocus")}
              </button>
            )}
          </div>
          <p className={hint}>
{embedded
              ? fieldText(lang, "imgEmbedded", {
                  size: humanSize(dataUriSize(image.src)),
                  path: "public/images/",
                })
              : fieldText(lang, "imgDropHint")}
          </p>
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void load(e.currentTarget.files?.[0] ?? null);
          e.currentTarget.value = "";
        }}
      />

      {focusOpen && image.src.trim() && (
        <FocusPicker image={image} onChange={onChange} readOnly={readOnly} />
      )}

      {cropState && (
        <CropDialog
          src={image.src}
          busy={cropState === "suruyor"}
          onApply={(box) => void crop(box)}
          onCancel={() => setCropState(null)}
        />
      )}

      {error && (
        <p className="mt-2 rounded bg-[#fdeeee] px-2 py-1 text-[11px] text-[#a3251f]">
          {error}
        </p>
      )}

      {/* A warning only when there is a real image: an empty alt is right on a
          block without an image, and a red border made every newly dropped
          block look broken. */}
      <label
        htmlFor={`${fieldId}-alt`}
        className="mt-2 block text-[11px] font-medium text-[#5c6672]"
      >
        {fieldText(lang, "imgAlt")}
      </label>
      <input
        ref={altRef}
        id={`${fieldId}-alt`}
        className={`${control} ${altMissing || altLooksLikeFileName ? "border-[#d99]" : ""}`}
        type="text"
        disabled={readOnly}
        value={image.alt}
        placeholder={fieldText(lang, "imgAltPlaceholder")}
        onChange={(e) => onChange({ ...image, alt: e.currentTarget.value })}
      />
      {altMissing && <p className={hint}>{fieldText(lang, altFromName ? "imgAltFromName" : "imgAltWarn")}</p>}
      {altLooksLikeFileName && <p className={hint}>{fieldText(lang, "imgAltFileName")}</p>}

      {!embedded && (
        <>
          <label
            htmlFor={`${fieldId}-src`}
            className="mt-2 block text-[11px] font-medium text-[#5c6672]"
          >
            {fieldText(lang, "imgUrl")}
          </label>
          <input
            id={`${fieldId}-src`}
            className={control}
            type="text"
            disabled={readOnly}
            value={image.src}
            placeholder={fieldText(lang, "imgUrlPlaceholder")}
            spellCheck={false}
            onChange={(e) =>
              // When an address is typed by hand, the generated sizes become invalid.
              onChange({ alt: image.alt, src: e.currentTarget.value })
            }
          />
        </>
      )}
    </div>
  );
}

/**
 * Does the alt text look like a file name: "IMG_2041", "DSC01234",
 * "Screenshot 2024-05-01", "kepenk-2.jpg". An old version filled an
 * uploaded image's alt text with the file name; those records are found
 * with this warning. It does not block, it only says: "kepenk-detay" could
 * be a real description, but a name without spaces and with digits very
 * likely is not.
 */
export function looksLikeFileName(alt: string): boolean {
  const t = alt.trim();
  if (!t) return false;
  if (/\.(jpe?g|png|webp|gif|avif|svg|heic)$/i.test(t)) return true;
  if (/^(img|dsc|dscn|dcim|pxl|mvimg|photo|image|screenshot|ekran[ _]?resmi|whatsapp[ _]image)[\s_-]*\d/i.test(t)) return true;
  return !/\s/.test(t) && /\d{3,}/.test(t) && /[_-]|\d{6,}/.test(t);
}

/**
 * The field props are written STRUCTURALLY, not with
 * CustomFieldRender<T>.
 *
 * CustomField<T> contains its own render, so the type becomes invariant:
 * CustomFieldRender<Image> and CustomFieldRender<Image | undefined> cannot
 * be assigned to each other. Some blocks require the image (Features),
 * others make it optional (Hero) — structural props cover both.
 */
type FieldProps<T> = {
  // Wide when reading (the value may be empty), narrow when writing (we never
  // write an empty value): that is how it fits both Puck's required and
  // optional signatures.
  field: { label?: string };
  value: T | undefined;
  onChange: (value: T) => void;
  readOnly?: boolean;
};

/** A single image — hero, hero-full, the features rows. */
export function ImageField({
  field,
  value,
  onChange,
  readOnly,
}: FieldProps<Image>) {
  return (
    <FieldLabel label={field.label ?? "Image"}>
      <ImagePicker value={value} onChange={onChange} readOnly={readOnly} />
    </FieldLabel>
  );
}

/** An image whose empty alt is filled from a name next to it (a logo, a person's photo). */
export function NamedImageField({
  field,
  value,
  onChange,
  readOnly,
}: FieldProps<Image>) {
  return (
    <FieldLabel label={field.label ?? "Image"}>
      <ImagePicker value={value} onChange={onChange} readOnly={readOnly} altFromName />
    </FieldLabel>
  );
}

/**
 * An image list — gallery and carousel.
 *
 * A single custom field instead of Puck's array field: a custom field
 * sees only its own value, so there is no other way to show an array
 * item's src and alt in the same box. The data shape does not change
 * (Image[]).
 */
export function ImageListField({
  field,
  value,
  onChange,
  readOnly,
}: FieldProps<Image[]>) {
  const lang = useLang();
  const list = value ?? [];

  const update = (i: number, updated: Image) =>
    onChange(list.map((g, j) => (j === i ? updated : g)));

  const isRename = (i: number, direction: -1 | 1) => {
    const target = i + direction;
    if (target < 0 || target >= list.length) return;
    const clone = [...list];
    [clone[i], clone[target]] = [clone[target], clone[i]];
    onChange(clone);
  };

  return (
    <FieldLabel label={field.label ?? "Images"}>
      <div className="flex flex-col gap-2">
        {list.map((image, i) => (
          <div key={`gorsel-${i}`}>
            <div className="mb-1 flex items-center justify-between text-[11px] text-[#8b949e]">
              <span>{i + 1}.</span>
              <span className="flex gap-1">
                <button
                  type="button"
                  className={button}
                  disabled={readOnly || i === 0}
                  onClick={() => isRename(i, -1)}
                  aria-label={fieldText(lang, "imgUp", { n: i + 1 })}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className={button}
                  disabled={readOnly || i === list.length - 1}
                  onClick={() => isRename(i, 1)}
                  aria-label={fieldText(lang, "imgDown", { n: i + 1 })}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className={button}
                  disabled={readOnly}
                  onClick={() => onChange(list.filter((_, j) => j !== i))}
                  aria-label={fieldText(lang, "imgDelete", { n: i + 1 })}
                >
                  {fieldText(lang, "imgRemove")}
                </button>
              </span>
            </div>
            <ImagePicker
              value={image}
              onChange={(updated) => update(i, updated)}
              readOnly={readOnly}
            />
          </div>
        ))}

        <button
          type="button"
          className={button}
          disabled={readOnly}
          onClick={() => onChange([...list, { ...EMPTY }])}
        >
          {fieldText(lang, "imgAdd")}
        </button>
      </div>
    </FieldLabel>
  );
}
