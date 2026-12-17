import { FieldLabel } from "@puckeditor/core";
import { alan } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { useId, useRef, useState } from "react";
import { gorselDepola } from "@/lib/image-store";
import type { Image } from "@/lib/types";
import { odakKonumu } from "@/lib/Media";
import {
  GorselHatasi,
  dataUriBoyut,
  dosyadanGorsel,
  gomuluMu,
  ilkGorselDosyasi,
  insanBoyut,
  kirpilmisGorsel,
} from "./image-io";
import { kirpilabilir, type Kutu } from "./kirpma";
import { KirpmaPenceresi } from "./KirpmaPenceresi";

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
const dugme =
  "rounded border border-[#c3c8ce] bg-white px-2 py-1 text-[12px] text-[#181818] hover:border-[#181818] disabled:opacity-50";

const BOS: Image = { src: "", alt: "" };

function Onizleme({ src, focus }: { src: string; focus?: Image["focus"] }) {
  const lang = useLang();
  if (!src) {
    return (
      <div className="grid h-14 w-[88px] shrink-0 place-items-center rounded border border-dashed border-[#c3c8ce] bg-[#f7f8f9] text-[10px] text-[#8b949e]">
        {alan(lang, "imgNone")}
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
      style={{ objectPosition: odakKonumu(focus) }}
    />
  );
}

/**
 * Odak noktası seçici: görselin tamamı gösteriliyor, tıklanan yer odak
 * oluyor. Blok görseli kendi oranına kestiğinde (object-cover) o kısım
 * görünür kalıyor. Klavyeyle de taşınabiliyor; Ortala odağı kaldırıyor.
 */
function OdakSecici({
  gorsel,
  onChange,
  readOnly,
}: {
  gorsel: Image;
  onChange: (v: Image) => void;
  readOnly?: boolean;
}) {
  const lang = useLang();
  const x = gorsel.focus?.x ?? 50;
  const y = gorsel.focus?.y ?? 50;
  const sinirla = (n: number) => Math.round(Math.min(100, Math.max(0, n)));
  const ayarla = (nx: number, ny: number) => {
    const fx = sinirla(nx);
    const fy = sinirla(ny);
    const { focus: _eski, ...geri } = gorsel;
    // Orta, odak yok demek: kayda gereksiz alan yazılmıyor.
    onChange(fx === 50 && fy === 50 ? geri : { ...geri, focus: { x: fx, y: fy } });
  };

  return (
    <div className="mt-2">
      <p className={hint}>{alan(lang, "imgFocusHint")}</p>
      <div className="mt-1 flex items-start gap-2">
        <button
          type="button"
          disabled={readOnly}
          aria-label={alan(lang, "imgFocusArea", { x, y })}
          data-odak-alani=""
          className="relative inline-block max-w-[200px] cursor-crosshair overflow-hidden rounded border border-[#e4e8ec] p-0 outline-none focus-visible:border-[#181818]"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            if (!r.width || !r.height) return;
            ayarla(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100);
          }}
          onKeyDown={(e) => {
            const adim = e.shiftKey ? 10 : 2;
            const yon: Record<string, [number, number]> = {
              ArrowLeft: [-adim, 0],
              ArrowRight: [adim, 0],
              ArrowUp: [0, -adim],
              ArrowDown: [0, adim],
            };
            const d = yon[e.key];
            if (!d) return;
            e.preventDefault();
            ayarla(x + d[0], y + d[1]);
          }}
        >
          {/* Studio içi önizleme — dekoratif, alt="" bilinçli. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={gorsel.src} alt="" draggable={false} className="block max-h-[140px] max-w-full" />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#181818]/60 shadow"
            style={{ left: `${x}%`, top: `${y}%` }}
          />
        </button>
        {gorsel.focus && (
          <button type="button" className={dugme} disabled={readOnly} onClick={() => ayarla(50, 50)}>
            {alan(lang, "imgFocusReset")}
          </button>
        )}
      </div>
    </div>
  );
}

export function GorselSecici({
  value,
  onChange,
  readOnly,
}: {
  value: Image | undefined;
  onChange: (v: Image) => void;
  readOnly?: boolean;
}) {
  const lang = useLang();
  const gorsel = value ?? BOS;
  const [uzerinde, setUzerinde] = useState(false);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [kirpiliyor, setKirpiliyor] = useState<"acik" | "suruyor" | null>(null);
  const [odakAcik, setOdakAcik] = useState(false);
  const dosyaRef = useRef<HTMLInputElement>(null);
  const altRef = useRef<HTMLInputElement>(null);
  const alanId = useId();

  const yukle = async (file: File | null) => {
    if (!file || readOnly) return;
    setHata(null);
    setYukleniyor(true);
    try {
      const { src, sources } = await dosyadanGorsel(file);
      // Önce tarayıcının görsel deposuna (IndexedDB) yaz: kayıt localStorage'a
      // data URI yerine kısa başvuruyla gitsin. Yazılamazsa sorun değil,
      // görsel kayıtta gömülü kalır (lib/image-store.ts).
      await Promise.all([src, ...(sources ?? []).map((s) => s.src)].map(gorselDepola));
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
      setHata(
        err instanceof GorselHatasi
          ? alan(lang, err.anahtar, err.veri)
          : alan(lang, "imgDecodeFail"),
      );
    } finally {
      setYukleniyor(false);
    }
  };

  const kirp = async (kutu: Kutu) => {
    if (readOnly) return;
    setHata(null);
    setKirpiliyor("suruyor");
    try {
      const { src, sources } = await kirpilmisGorsel(gorsel.src, kutu);
      await Promise.all([src, ...(sources ?? []).map((s) => s.src)].map(gorselDepola));
      // Alt metni kalıyor (konu aynı). Odak eski çerçeveye göreydi: gidiyor.
      const { focus: _eski, sources: _eskiler, ...geri } = gorsel;
      onChange({ ...geri, src, ...(sources ? { sources } : {}) });
      setKirpiliyor(null);
    } catch (err) {
      setHata(
        err instanceof GorselHatasi
          ? alan(lang, err.anahtar, err.veri)
          : alan(lang, "imgDecodeFail"),
      );
      setKirpiliyor(null);
    }
  };

  const gomulu = gomuluMu(gorsel.src);
  const altEksik = Boolean(gorsel.src.trim()) && !gorsel.alt.trim();
  const altDosyaAdi = Boolean(gorsel.src.trim()) && dosyaAdinaBenziyor(gorsel.alt);

  return (
    <div
      onDragOver={(e) => {
        if (readOnly) return;
        e.preventDefault();
        setUzerinde(true);
      }}
      onDragLeave={() => setUzerinde(false)}
      onDrop={(e) => {
        e.preventDefault();
        setUzerinde(false);
        void yukle(ilkGorselDosyasi(e.dataTransfer));
      }}
      className={`rounded border p-2 ${
        uzerinde ? "border-[#181818] bg-[#f2f4f6]" : "border-[#e4e8ec] bg-white"
      }`}
    >
      <div className="flex items-start gap-2">
        <Onizleme src={gorsel.src} focus={gorsel.focus} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              className={dugme}
              disabled={readOnly || yukleniyor}
              onClick={() => dosyaRef.current?.click()}
            >
              {yukleniyor ? alan(lang, "imgUploading") : alan(lang, "imgPick")}
            </button>
            {gorsel.src && (
              <button
                type="button"
                className={dugme}
                disabled={readOnly}
                // Alt metni de gidiyor: sonra yazılan adres başka bir
                // görsele gider, eski açıklama ona ait değil.
                onClick={() => onChange({ src: "", alt: "" })}
              >
                {alan(lang, "imgRemove")}
              </button>
            )}
            {kirpilabilir(gorsel.src) && (
              <button
                type="button"
                className={dugme}
                disabled={readOnly || yukleniyor || kirpiliyor !== null}
                onClick={() => setKirpiliyor("acik")}
              >
                {alan(lang, "imgCrop")}
              </button>
            )}
            {gorsel.src.trim() && (
              <button
                type="button"
                className={dugme}
                disabled={readOnly}
                aria-expanded={odakAcik}
                onClick={() => setOdakAcik((a) => !a)}
              >
                {alan(lang, "imgFocus")}
              </button>
            )}
          </div>
          <p className={hint}>
{gomulu
              ? alan(lang, "imgEmbedded", {
                  size: insanBoyut(dataUriBoyut(gorsel.src)),
                  path: "public/images/",
                })
              : alan(lang, "imgDropHint")}
          </p>
        </div>
      </div>

      <input
        ref={dosyaRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void yukle(e.currentTarget.files?.[0] ?? null);
          e.currentTarget.value = "";
        }}
      />

      {odakAcik && gorsel.src.trim() && (
        <OdakSecici gorsel={gorsel} onChange={onChange} readOnly={readOnly} />
      )}

      {kirpiliyor && (
        <KirpmaPenceresi
          src={gorsel.src}
          mesgul={kirpiliyor === "suruyor"}
          onApply={(kutu) => void kirp(kutu)}
          onCancel={() => setKirpiliyor(null)}
        />
      )}

      {hata && (
        <p className="mt-2 rounded bg-[#fdeeee] px-2 py-1 text-[11px] text-[#a3251f]">
          {hata}
        </p>
      )}

      {/* Uyarı yalnızca gerçek bir görsel varken: görselsiz blokta boş alt
          doğru, kırmızı kenarlık yeni bırakılan her bloğu hatalı gösteriyordu. */}
      <label
        htmlFor={`${alanId}-alt`}
        className="mt-2 block text-[11px] font-medium text-[#5c6672]"
      >
        {alan(lang, "imgAlt")}
      </label>
      <input
        ref={altRef}
        id={`${alanId}-alt`}
        className={`${control} ${altEksik || altDosyaAdi ? "border-[#d99]" : ""}`}
        type="text"
        disabled={readOnly}
        value={gorsel.alt}
        placeholder={alan(lang, "imgAltPlaceholder")}
        onChange={(e) => onChange({ ...gorsel, alt: e.currentTarget.value })}
      />
      {altEksik && <p className={hint}>{alan(lang, "imgAltWarn")}</p>}
      {altDosyaAdi && <p className={hint}>{alan(lang, "imgAltFileName")}</p>}

      {!gomulu && (
        <>
          <label
            htmlFor={`${alanId}-src`}
            className="mt-2 block text-[11px] font-medium text-[#5c6672]"
          >
            {alan(lang, "imgUrl")}
          </label>
          <input
            id={`${alanId}-src`}
            className={control}
            type="text"
            disabled={readOnly}
            value={gorsel.src}
            placeholder={alan(lang, "imgUrlPlaceholder")}
            spellCheck={false}
            onChange={(e) =>
              // Elle adres yazılınca üretilmiş boyutlar geçersiz kalır.
              onChange({ alt: gorsel.alt, src: e.currentTarget.value })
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
export function dosyaAdinaBenziyor(alt: string): boolean {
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
type AlanProps<T> = {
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
}: AlanProps<Image>) {
  return (
    <FieldLabel label={field.label ?? "Image"}>
      <GorselSecici value={value} onChange={onChange} readOnly={readOnly} />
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
}: AlanProps<Image[]>) {
  const lang = useLang();
  const liste = value ?? [];

  const degistir = (i: number, yeni: Image) =>
    onChange(liste.map((g, j) => (j === i ? yeni : g)));

  const tasi = (i: number, yon: -1 | 1) => {
    const hedef = i + yon;
    if (hedef < 0 || hedef >= liste.length) return;
    const kopya = [...liste];
    [kopya[i], kopya[hedef]] = [kopya[hedef], kopya[i]];
    onChange(kopya);
  };

  return (
    <FieldLabel label={field.label ?? "Images"}>
      <div className="flex flex-col gap-2">
        {liste.map((gorsel, i) => (
          <div key={`gorsel-${i}`}>
            <div className="mb-1 flex items-center justify-between text-[11px] text-[#8b949e]">
              <span>{i + 1}.</span>
              <span className="flex gap-1">
                <button
                  type="button"
                  className={dugme}
                  disabled={readOnly || i === 0}
                  onClick={() => tasi(i, -1)}
                  aria-label={alan(lang, "imgUp", { n: i + 1 })}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className={dugme}
                  disabled={readOnly || i === liste.length - 1}
                  onClick={() => tasi(i, 1)}
                  aria-label={alan(lang, "imgDown", { n: i + 1 })}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className={dugme}
                  disabled={readOnly}
                  onClick={() => onChange(liste.filter((_, j) => j !== i))}
                  aria-label={alan(lang, "imgDelete", { n: i + 1 })}
                >
                  {alan(lang, "imgRemove")}
                </button>
              </span>
            </div>
            <GorselSecici
              value={gorsel}
              onChange={(yeni) => degistir(i, yeni)}
              readOnly={readOnly}
            />
          </div>
        ))}

        <button
          type="button"
          className={dugme}
          disabled={readOnly}
          onClick={() => onChange([...liste, { ...BOS }])}
        >
          {alan(lang, "imgAdd")}
        </button>
      </div>
    </FieldLabel>
  );
}
