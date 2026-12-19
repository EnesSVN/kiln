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
import { isCroppable, type Box } from "./kirpma";
import { CropDialog } from "./KirpmaPenceresi";

/**
 * Görsel alanı: dosya seç / sürükle-bırak / adres yapıştır — üçü bir arada,
 * önizleme ve alt metniyle birlikte.
 *
 * Alt metni ayrı bir alan DEĞİL: kural 7 alt'ı zorunlu tutuyor, ayrı alan
 * olduğunda kullanıcı görseli değiştirip alt metnini eski haliyle bırakıyordu.
 * İkisi aynı kutuda durunca "bu görselin açıklaması" ilişkisi görünür oluyor.
 *
 * ZIP'e GİTMEZ (puck/ studio'ya ait).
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
    // Studio içi önizleme — kural 7'nin alt zorunluluğu render edilen siteye
    // ait; buradaki kopya dekoratif, alt="" bilinçli.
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
 * Odak noktası seçici: görselin tamamı gösteriliyor, tıklanan yer odak
 * oluyor. Blok görseli kendi oranına kestiğinde (object-cover) o kısım
 * görünür kalıyor. Klavyeyle de taşınabiliyor; Ortala odağı kaldırıyor.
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
    // Orta, odak yok demek: kayda gereksiz alan yazılmıyor.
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
          {/* Studio içi önizleme — dekoratif, alt="" bilinçli. */}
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
}: {
  value: Image | undefined;
  onChange: (v: Image) => void;
  readOnly?: boolean;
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
      // Önce tarayıcının görsel deposuna (IndexedDB) yaz: kayıt localStorage'a
      // data URI yerine kısa başvuruyla gitsin. Yazılamazsa sorun değil,
      // görsel kayıtta gömülü kalır (lib/image-store.ts).
      await Promise.all([src, ...(sources ?? []).map((s) => s.src)].map(storeImage));
      /*
        Yeni görsel = YENİ ve BOŞ alt metni.

        Eskisi korunuyordu: kepenk fotoğrafının alt metni ("Yarı açık
        otomatik çelik kepenk…") yerine başka bir fotoğraf yüklendiğinde
        olduğu gibi kalıyordu. Sonra dosya adıyla dolduruldu; "IMG_2041"
        boş değil, bu yüzden indirmedeki alt metni denetimi (kural 7) hiç
        devreye girmiyordu ve ekran okuyucu anlamsız bir ad okuyordu.
        Yanlış alt, boş alttan kötü: boş olan editörde uyarı veriyor ve
        indirmeyi durduruyor. İmleç alt metni kutusuna gidiyor ki kullanıcı
        hemen yazsın.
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
      // Alt metni kalıyor (konu aynı). Odak eski çerçeveye göreydi: gidiyor.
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
                // Alt metni de gidiyor: sonra yazılan adres başka bir
                // görsele gider, eski açıklama ona ait değil.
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

      {/* Uyarı yalnızca gerçek bir görsel varken: görselsiz blokta boş alt
          doğru, kırmızı kenarlık yeni bırakılan her bloğu hatalı gösteriyordu. */}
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
      {altMissing && <p className={hint}>{fieldText(lang, "imgAltWarn")}</p>}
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
              // Elle adres yazılınca üretilmiş boyutlar geçersiz kalır.
              onChange({ alt: image.alt, src: e.currentTarget.value })
            }
          />
        </>
      )}
    </div>
  );
}

/**
 * Alt metni bir dosya adına mı benziyor: "IMG_2041", "DSC01234",
 * "Screenshot 2024-05-01", "kepenk-2.jpg". Eski sürüm yüklenen görselin
 * alt metnini dosya adıyla dolduruyordu; o kayıtlar bu uyarıyla bulunuyor.
 * Engellemiyor, yalnızca söylüyor: "kepenk-detay" gerçek bir açıklama da
 * olabilir, ama boşluksuz ve rakamlı bir ad büyük olasılıkla değil.
 */
export function looksLikeFileName(alt: string): boolean {
  const t = alt.trim();
  if (!t) return false;
  if (/\.(jpe?g|png|webp|gif|avif|svg|heic)$/i.test(t)) return true;
  if (/^(img|dsc|dscn|dcim|pxl|mvimg|photo|image|screenshot|ekran[ _]?resmi|whatsapp[ _]image)[\s_-]*\d/i.test(t)) return true;
  return !/\s/.test(t) && /\d{3,}/.test(t) && /[_-]|\d{6,}/.test(t);
}

/**
 * Alan props'u YAPISAL yazıldı, CustomFieldRender<T> ile değil.
 *
 * CustomField<T> kendi render'ını içerdiği için tip değişmez (invariant)
 * hale geliyor: CustomFieldRender<Image> ile CustomFieldRender<Image |
 * undefined> birbirine atanamıyor. Bazı bloklarda görsel zorunlu (Features),
 * bazılarında opsiyonel (Hero) — yapısal props ikisini de karşılıyor.
 */
type FieldProps<T> = {
  // Okurken geniş (değer boş gelebilir), yazarken dar (boş değer yazmayız):
  // Puck'ın hem zorunlu hem opsiyonel imzasına bu şekilde oturuyor.
  field: { label?: string };
  value: T | undefined;
  onChange: (value: T) => void;
  readOnly?: boolean;
};

/** Tek görsel — hero, hero-full, features şeritleri. */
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

/**
 * Görsel listesi — galeri ve carousel.
 *
 * Puck'ın array alanı yerine tek özel alan: özel alan yalnızca kendi
 * değerini görüyor, dolayısıyla dizi elemanının src'si ile alt'ını aynı
 * kutuda göstermenin başka yolu yok. Veri şekli değişmiyor (Image[]).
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
