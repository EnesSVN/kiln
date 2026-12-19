import { useState } from "react";
import { langName } from "@/blocks/LanguageSwitch/LanguageSwitch";
import { LANG_CODE, secondLang } from "@/lib/pages-core.mjs";
import { siteUrl } from "@/lib/site-adresi.mjs";
import type { Meta } from "@/lib/types";
import { type Lang, ui } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";

/**
 * Meta paneli — SEO çıktısını doğrudan belirleyen alanlar.
 *
 * Bunlar önceden yalnızca JSON elle düzenlenerek değişiyordu; başlık ve
 * açıklama ise arama sonucunda görünen tek şey. Sayaçlar Google'ın pratikte
 * kestiği uzunlukları gösteriyor (60 / 160) — limit aşınca engellemiyoruz,
 * sadece uyarıyoruz.
 */
const LIMIT = { title: 60, description: 160 };

/** İkinci dil listesi. Kod "de", ad o dilin kendi dilinde ("Deutsch"). */
const LANGS = ["en", "tr", "de", "fr", "es", "it", "nl", "pt", "ru", "ar", "ja", "zh"];

const baseLang = (code: string) => code.trim().toLowerCase().split("-")[0];

const section = "border-b border-[#ececee] px-5 py-5";
const legend = "mb-3 text-[11px] font-semibold uppercase tracking-wide text-[#71717a]";
const rowLabel = "text-[12px] text-[#18181b]";
const control =
  "w-full rounded border border-[#e4e4e7] bg-white px-2 py-1.5 text-[13px] text-[#18181b] outline-none focus:border-[#6366f1] focus:ring-2 focus:ring-[#6366f1]/15";

function Counter({ value, limit, lang }: { value: string; limit: number; lang: Lang }) {
  const n = value.length;
  const exceeded = n > limit;
  return (
    <span className={`text-[11px] ${exceeded ? "font-semibold text-[#a12a2a]" : "text-[#8b949e]"}`}>
      {n}/{limit}
      {exceeded ? ` — ${ui(lang, "metaTooLong")}` : ""}
    </span>
  );
}

export function MetaPanel({
  meta,
  onChange,
  secondLangPageCount = 0,
  onAltLangAdd,
  onAltLangRemove,
  onClose,
}: {
  meta: Meta;
  onChange: (next: Meta) => void;
  /** İkinci dildeki sayfa sayısı — kaldırma onayında söyleniyor. */
  secondLangPageCount?: number;
  /** İkinci dili açar; sayfalar da değiştiği için meta yamasından ayrı. */
  onAltLangAdd?: (code: string) => void;
  onAltLangRemove?: () => void;
  onClose: () => void;
}) {
  const lang = useLang();
  const patch = (part: Partial<Meta>) => onChange({ ...meta, ...part });
  const second = secondLang(meta);

  /*
    Sitenin dili yazılırken ikinci dille aynı olursa ikinci dilin sayfaları
    hiçbir dile ait olmazdı (adresleri "en/..." ama "en" artık ikinci dil
    değil) ve kayıt bir sonraki açılışta okunamazdı. Çakışan değer kutuda
    kalıyor ama siteye yazılmıyor; dışarıdan gelen değişiklik kutuyu
    yeniliyor (geo kutularıyla aynı desen).
  */
  const [langInput, setLangText] = useState(meta.lang);
  const [seenLang, setSeenLang] = useState(meta.lang);
  if (meta.lang !== seenLang) {
    setSeenLang(meta.lang);
    setLangText(meta.lang);
  }
  const langConflicts = Boolean(second) && baseLang(langInput) === second;
  const onLangInput = (value: string) => {
    setLangText(value);
    if (second && baseLang(value) === second) return;
    setSeenLang(value);
    patch({ lang: value });
  };
  const business = meta.business ?? { name: "" };
  /**
   * Koordinatlar metin olarak tutuluyor: kullanıcı "41." yazarken sayıya
   * çevirip geri yazsaydık imleç zıplardı. Sayıya ancak ikisi de geçerliyken
   * dönüyor; biri boş/geçersizse geo tamamen kaldırılıyor.
   */
  const buildGeoInput = (g: Meta["business"]) => ({
    lat: g?.geo ? String(g.geo[0]) : "",
    lng: g?.geo ? String(g.geo[1]) : "",
  });
  const [geoInput, setGeoText] = useState(() => buildGeoInput(meta.business));

  /**
   * Dışarıdan gelen koordinat değişince metin kutuları da yenilensin.
   *
   * Tek yerel kopya bu: kullanıcı "41." yazarken sayıya çevirip geri
   * yazsaydık imleç zıplardı. Ama kopya bir kez kuruluyordu — site
   * sıfırlanınca ya da başka siteye geçilince kutularda eski koordinat
   * kalıyordu. Render sırasında düzeltmek React'in önerdiği desen.
   */
  const incomingGeo = meta.business?.geo;
  const [seenGeo, setSeenGeo] = useState(incomingGeo);
  if (incomingGeo !== seenGeo) {
    setSeenGeo(incomingGeo);
    setGeoText(buildGeoInput(meta.business));
  }

  const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));
  const validLat = (n: number | null) => n !== null && Number.isFinite(n) && Math.abs(n) <= 90;
  const validLng = (n: number | null) => n !== null && Number.isFinite(n) && Math.abs(n) <= 180;

  const isEmpty = geoInput.lat.trim() === "" && geoInput.lng.trim() === "";
  const geoInvalid =
    !isEmpty && !(validLat(num(geoInput.lat)) && validLng(num(geoInput.lng)));

  const onGeoInput = (axis: "lat" | "lng", value: string) => {
    const nextValue = { ...geoInput, [axis]: value };
    setGeoText(nextValue);
    const la = num(nextValue.lat);
    const lo = num(nextValue.lng);
    const valid = validLat(la) && validLng(lo);
    patchBusiness({ geo: valid ? [la as number, lo as number] : undefined });
  };

  /*
    Ad boşken de öteki alanlar saklanıyor. Eskiden ad boşalınca bütün kayıt
    siliniyordu: adı düzeltmek için silen kullanıcı telefonu, adresi ve
    koordinatı kalıcı kaybediyor, ad boşken yazılan telefon da yutuluyordu.
    JSON-LD'nin ad olmadan basılmaması artık indirilen projenin işi
    (localBusinessJsonLd); burada yalnızca her şey boşalınca kayıt kalkıyor.
  */
  const patchBusiness = (part: Partial<NonNullable<Meta["business"]>>) => {
    const next = { ...business, ...part };
    const filled = [next.name, next.phone, next.address].some((v) => v?.trim()) || Boolean(next.geo);
    patch({ business: filled ? next : undefined });
  };
  const unnamedBusiness =
    !business.name.trim() && ([business.phone, business.address].some((v) => v?.trim()) || Boolean(business.geo));

  return (
    <aside className="kiln-panel flex h-full w-full flex-col overflow-y-auto bg-white">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-[#ececee] bg-white/95 px-5 py-3.5 backdrop-blur">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#18181b]">{ui(lang, "metaTitle")}</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-2.5 py-1 text-[12px] font-medium text-[#71717a] hover:bg-[#f4f4f5] hover:text-[#18181b]"
        >
          {ui(lang, "close")}
        </button>
      </header>

      <div className={section}>
        <p className={legend}>{ui(lang, "metaSerpTitle")}</p>
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="flex items-center justify-between">
              <span className={rowLabel}>{ui(lang, "metaPageTitle")}</span>
              <Counter value={meta.title} limit={LIMIT.title} lang={lang} />
            </span>
            {/*
              maxLength ŞART, sayaç yetmiyor.

              Sayaç yalnızca uyarıyordu; 60'ı aşan başlık depoya yazılıyor,
              sonraki açılışta şema (meta.title ≤ 60) siteyi reddediyor ve
              kullanıcı bütün sayfasını kaybediyordu. Sınır artık girişte.
              Şema da artık reddetmiyor, kesiyor (lib/schema.ts · sinirliMetin);
              girişteki sınır kullanıcının neyin kesileceğini görmesi için.
            */}
            <input
              className={control}
              maxLength={LIMIT.title}
              value={meta.title}
              onChange={(e) => patch({ title: e.currentTarget.value })}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="flex items-center justify-between">
              <span className={rowLabel}>{ui(lang, "metaDescription")}</span>
              <Counter value={meta.description} limit={LIMIT.description} lang={lang} />
            </span>
            <textarea
              className={`${control} min-h-[80px]`}
              maxLength={LIMIT.description}
              value={meta.description}
              onChange={(e) => patch({ description: e.currentTarget.value })}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className={rowLabel}>{ui(lang, "metaLang")}</span>
            <input
              className={control}
              value={langInput}
              spellCheck={false}
              aria-invalid={langConflicts || undefined}
              onChange={(e) => onLangInput(e.currentTarget.value)}
            />
            {langConflicts ? (
              <span className="text-[11px] leading-snug text-[#a12a2a]">{ui(lang, "metaLangSameAsAlt")}</span>
            ) : null}
          </label>

          {/*
            İkinci dil. Seçmek sayfa ekliyor, kaldırmak sayfa siliyor; bu
            yüzden düz bir meta alanı değil, editörün sayfa işlemleri.
            Dil değiştirmek: kaldırıp yenisini eklemek (adresler değişiyor).
          */}
          {onAltLangAdd && onAltLangRemove ? (
            <div className="flex flex-col gap-1">
              <span className={rowLabel} id="ikinci-dil-etiketi">
                {ui(lang, "metaAltLang")}
              </span>
              {second ? (
                <>
                  <span className="text-[13px] text-[#18181b]">
                    {langName(second)} <span className="text-[#8b949e]">({second})</span>
                  </span>
                  <span className="text-[11px] leading-snug text-[#8b949e]">
                    {ui(lang, "metaAltLangOn", { name: langName(second), code: second })}
                  </span>
                  <button
                    type="button"
                    className="self-start rounded px-2 py-1 text-[12px] text-[#a12a2a] hover:bg-[#fbeaea]"
                    onClick={() => {
                      const question = ui(lang, "metaAltLangRemoveConfirm", {
                        name: langName(second),
                        count: secondLangPageCount,
                      });
                      if (window.confirm(question)) onAltLangRemove();
                    }}
                  >
                    {ui(lang, "metaAltLangRemove", { name: langName(second) })}
                  </button>
                </>
              ) : (
                <>
                  <select
                    className={control}
                    aria-labelledby="ikinci-dil-etiketi"
                    value=""
                    onChange={(e) => {
                      const code = e.currentTarget.value;
                      if (LANG_CODE.test(code)) onAltLangAdd(code);
                    }}
                  >
                    <option value="">{ui(lang, "metaAltLangNone")}</option>
                    {LANGS.filter((k) => k !== baseLang(meta.lang)).map((k) => (
                      <option key={k} value={k}>
                        {langName(k)} ({k})
                      </option>
                    ))}
                  </select>
                  <span className="text-[11px] leading-snug text-[#8b949e]">
                    {ui(lang, "metaAltLangHint")}
                  </span>
                </>
              )}
            </div>
          ) : null}

          {/*
            Yayın adresi. Girilmezse indirilen proje example.com ile
            çıkıyordu ve README yalnızca git'e girmeyen .env.local'ı
            anlatıyordu; Vercel'den yayına alan kullanıcının site haritası
            ve paylaşım kartları sessizce yanlış adresi gösteriyordu.
          */}
          <label className="flex flex-col gap-1">
            <span className={rowLabel}>{ui(lang, "metaUrl")}</span>
            <input
              className={control}
              value={meta.url ?? ""}
              placeholder="https://..."
              spellCheck={false}
              inputMode="url"
              aria-invalid={Boolean(meta.url?.trim()) && !siteUrl(meta.url)}
              onChange={(e) => patch({ url: e.currentTarget.value || undefined })}
            />
            <span
              className={`text-[11px] leading-snug ${
                meta.url?.trim() && !siteUrl(meta.url) ? "font-semibold text-[#a12a2a]" : "text-[#8b949e]"
              }`}
            >
              {meta.url?.trim() && !siteUrl(meta.url) ? ui(lang, "metaUrlInvalid") : ui(lang, "metaUrlHint")}
            </span>
          </label>

          <label className="flex flex-col gap-1">
            <span className={rowLabel}>{ui(lang, "metaOg")}</span>
            <input
              className={control}
              value={meta.ogImage ?? ""}
              placeholder="https://..."
              spellCheck={false}
              onChange={(e) => patch({ ogImage: e.currentTarget.value || undefined })}
            />
          </label>
        </div>
      </div>

      <div className={section}>
        <p className={legend}>{ui(lang, "metaBusiness")}</p>
        <p className="-mt-2 mb-3 text-[11px] leading-snug text-[#8b949e]">
          {ui(lang, "metaBusinessHint")}
        </p>
        <div className="flex flex-col gap-3">
          {(
            [
              ["name", "metaName"],
              ["phone", "metaPhone"],
              ["address", "metaAddress"],
            ] as const
          ).map(([fieldName, key]) => (
            <label key={fieldName} className="flex flex-col gap-1">
              <span className={rowLabel}>{ui(lang, key)}</span>
              <input
                className={control}
                value={business[fieldName] ?? ""}
                aria-invalid={fieldName === "name" && unnamedBusiness ? true : undefined}
                onChange={(e) => patchBusiness({ [fieldName]: e.currentTarget.value })}
              />
              {fieldName === "name" && unnamedBusiness ? (
                <span className="text-[11px] font-semibold leading-snug text-[#a12a2a]">
                  {ui(lang, "metaBusinessNoName")}
                </span>
              ) : null}
            </label>
          ))}

          {/*
            Koordinat. Demo sitesinden devralınan geo değeri panelde hiç
            görünmediği için kullanıcı Kadıköy adresiyle Zeytinburnu
            koordinatı yayınlayabiliyordu. İkisi de boşsa JSON-LD'ye geo
            hiç yazılmıyor.
          */}
          <div className="flex flex-col gap-1">
            <span className={rowLabel}>{ui(lang, "metaGeo")}</span>
            <div className="flex gap-2">
              {(["lat", "lng"] as const).map((axis) => (
                <label key={axis} className="flex flex-1 flex-col gap-1">
                  <span className="text-[10px] text-[#8b949e]">
                    {ui(lang, axis === "lat" ? "metaLat" : "metaLng")}
                  </span>
                  <input
                    className={control}
                    inputMode="decimal"
                    value={geoInput[axis]}
                    placeholder={axis === "lat" ? "41.0082" : "28.9784"}
                    onChange={(e) => onGeoInput(axis, e.currentTarget.value)}
                  />
                </label>
              ))}
            </div>
            <p className="text-[11px] leading-snug text-[#8b949e]">
              {geoInvalid ? ui(lang, "metaGeoInvalid") : ui(lang, "metaGeoHint")}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}
