import { useState } from "react";
import { dilAdi } from "@/blocks/LanguageSwitch/LanguageSwitch";
import { DIL_KODU, ikinciDil } from "@/lib/pages-core.mjs";
import { siteAdresi } from "@/lib/site-adresi.mjs";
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
const DILLER = ["en", "tr", "de", "fr", "es", "it", "nl", "pt", "ru", "ar", "ja", "zh"];

const taban = (kod: string) => kod.trim().toLowerCase().split("-")[0];

const section = "border-b border-[#ececee] px-5 py-5";
const legend = "mb-3 text-[11px] font-semibold uppercase tracking-wide text-[#71717a]";
const rowLabel = "text-[12px] text-[#18181b]";
const control =
  "w-full rounded border border-[#e4e4e7] bg-white px-2 py-1.5 text-[13px] text-[#18181b] outline-none focus:border-[#6366f1] focus:ring-2 focus:ring-[#6366f1]/15";

function Sayac({ value, limit, lang }: { value: string; limit: number; lang: Lang }) {
  const n = value.length;
  const asti = n > limit;
  return (
    <span className={`text-[11px] ${asti ? "font-semibold text-[#a12a2a]" : "text-[#8b949e]"}`}>
      {n}/{limit}
      {asti ? ` — ${ui(lang, "metaTooLong")}` : ""}
    </span>
  );
}

export function MetaPanel({
  meta,
  onChange,
  ikinciDilSayfasi = 0,
  onAltLangAdd,
  onAltLangRemove,
  onClose,
}: {
  meta: Meta;
  onChange: (next: Meta) => void;
  /** İkinci dildeki sayfa sayısı — kaldırma onayında söyleniyor. */
  ikinciDilSayfasi?: number;
  /** İkinci dili açar; sayfalar da değiştiği için meta yamasından ayrı. */
  onAltLangAdd?: (kod: string) => void;
  onAltLangRemove?: () => void;
  onClose: () => void;
}) {
  const lang = useLang();
  const patch = (part: Partial<Meta>) => onChange({ ...meta, ...part });
  const ikinci = ikinciDil(meta);

  /*
    Sitenin dili yazılırken ikinci dille aynı olursa ikinci dilin sayfaları
    hiçbir dile ait olmazdı (adresleri "en/..." ama "en" artık ikinci dil
    değil) ve kayıt bir sonraki açılışta okunamazdı. Çakışan değer kutuda
    kalıyor ama siteye yazılmıyor; dışarıdan gelen değişiklik kutuyu
    yeniliyor (geo kutularıyla aynı desen).
  */
  const [dilMetni, setDilMetni] = useState(meta.lang);
  const [gorulenDil, setGorulenDil] = useState(meta.lang);
  if (meta.lang !== gorulenDil) {
    setGorulenDil(meta.lang);
    setDilMetni(meta.lang);
  }
  const dilCakisiyor = Boolean(ikinci) && taban(dilMetni) === ikinci;
  const dilYaz = (deger: string) => {
    setDilMetni(deger);
    if (ikinci && taban(deger) === ikinci) return;
    setGorulenDil(deger);
    patch({ lang: deger });
  };
  const business = meta.business ?? { name: "" };
  /**
   * Koordinatlar metin olarak tutuluyor: kullanıcı "41." yazarken sayıya
   * çevirip geri yazsaydık imleç zıplardı. Sayıya ancak ikisi de geçerliyken
   * dönüyor; biri boş/geçersizse geo tamamen kaldırılıyor.
   */
  const geoMetniniKur = (g: Meta["business"]) => ({
    lat: g?.geo ? String(g.geo[0]) : "",
    lng: g?.geo ? String(g.geo[1]) : "",
  });
  const [geoMetni, setGeoMetni] = useState(() => geoMetniniKur(meta.business));

  /**
   * Dışarıdan gelen koordinat değişince metin kutuları da yenilensin.
   *
   * Tek yerel kopya bu: kullanıcı "41." yazarken sayıya çevirip geri
   * yazsaydık imleç zıplardı. Ama kopya bir kez kuruluyordu — site
   * sıfırlanınca ya da başka siteye geçilince kutularda eski koordinat
   * kalıyordu. Render sırasında düzeltmek React'in önerdiği desen.
   */
  const disGeo = meta.business?.geo;
  const [gorulenGeo, setGorulenGeo] = useState(disGeo);
  if (disGeo !== gorulenGeo) {
    setGorulenGeo(disGeo);
    setGeoMetni(geoMetniniKur(meta.business));
  }

  const sayi = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));
  const gecerliEnlem = (n: number | null) => n !== null && Number.isFinite(n) && Math.abs(n) <= 90;
  const gecerliBoylam = (n: number | null) => n !== null && Number.isFinite(n) && Math.abs(n) <= 180;

  const bosMu = geoMetni.lat.trim() === "" && geoMetni.lng.trim() === "";
  const geoGecersiz =
    !bosMu && !(gecerliEnlem(sayi(geoMetni.lat)) && gecerliBoylam(sayi(geoMetni.lng)));

  const geoYaz = (eksen: "lat" | "lng", deger: string) => {
    const sonraki = { ...geoMetni, [eksen]: deger };
    setGeoMetni(sonraki);
    const la = sayi(sonraki.lat);
    const lo = sayi(sonraki.lng);
    const gecerli = gecerliEnlem(la) && gecerliBoylam(lo);
    patchBusiness({ geo: gecerli ? [la as number, lo as number] : undefined });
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
    const dolu = [next.name, next.phone, next.address].some((v) => v?.trim()) || Boolean(next.geo);
    patch({ business: dolu ? next : undefined });
  };
  const adsizIsletme =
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
              <Sayac value={meta.title} limit={LIMIT.title} lang={lang} />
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
              <Sayac value={meta.description} limit={LIMIT.description} lang={lang} />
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
              value={dilMetni}
              spellCheck={false}
              aria-invalid={dilCakisiyor || undefined}
              onChange={(e) => dilYaz(e.currentTarget.value)}
            />
            {dilCakisiyor ? (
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
              {ikinci ? (
                <>
                  <span className="text-[13px] text-[#18181b]">
                    {dilAdi(ikinci)} <span className="text-[#8b949e]">({ikinci})</span>
                  </span>
                  <span className="text-[11px] leading-snug text-[#8b949e]">
                    {ui(lang, "metaAltLangOn", { name: dilAdi(ikinci), code: ikinci })}
                  </span>
                  <button
                    type="button"
                    className="self-start rounded px-2 py-1 text-[12px] text-[#a12a2a] hover:bg-[#fbeaea]"
                    onClick={() => {
                      const soru = ui(lang, "metaAltLangRemoveConfirm", {
                        name: dilAdi(ikinci),
                        count: ikinciDilSayfasi,
                      });
                      if (window.confirm(soru)) onAltLangRemove();
                    }}
                  >
                    {ui(lang, "metaAltLangRemove", { name: dilAdi(ikinci) })}
                  </button>
                </>
              ) : (
                <>
                  <select
                    className={control}
                    aria-labelledby="ikinci-dil-etiketi"
                    value=""
                    onChange={(e) => {
                      const kod = e.currentTarget.value;
                      if (DIL_KODU.test(kod)) onAltLangAdd(kod);
                    }}
                  >
                    <option value="">{ui(lang, "metaAltLangNone")}</option>
                    {DILLER.filter((k) => k !== taban(meta.lang)).map((k) => (
                      <option key={k} value={k}>
                        {dilAdi(k)} ({k})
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
              aria-invalid={Boolean(meta.url?.trim()) && !siteAdresi(meta.url)}
              onChange={(e) => patch({ url: e.currentTarget.value || undefined })}
            />
            <span
              className={`text-[11px] leading-snug ${
                meta.url?.trim() && !siteAdresi(meta.url) ? "font-semibold text-[#a12a2a]" : "text-[#8b949e]"
              }`}
            >
              {meta.url?.trim() && !siteAdresi(meta.url) ? ui(lang, "metaUrlInvalid") : ui(lang, "metaUrlHint")}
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
          ).map(([alanAdi, anahtar]) => (
            <label key={alanAdi} className="flex flex-col gap-1">
              <span className={rowLabel}>{ui(lang, anahtar)}</span>
              <input
                className={control}
                value={business[alanAdi] ?? ""}
                aria-invalid={alanAdi === "name" && adsizIsletme ? true : undefined}
                onChange={(e) => patchBusiness({ [alanAdi]: e.currentTarget.value })}
              />
              {alanAdi === "name" && adsizIsletme ? (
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
              {(["lat", "lng"] as const).map((eksen) => (
                <label key={eksen} className="flex flex-1 flex-col gap-1">
                  <span className="text-[10px] text-[#8b949e]">
                    {ui(lang, eksen === "lat" ? "metaLat" : "metaLng")}
                  </span>
                  <input
                    className={control}
                    inputMode="decimal"
                    value={geoMetni[eksen]}
                    placeholder={eksen === "lat" ? "41.0082" : "28.9784"}
                    onChange={(e) => geoYaz(eksen, e.currentTarget.value)}
                  />
                </label>
              ))}
            </div>
            <p className="text-[11px] leading-snug text-[#8b949e]">
              {geoGecersiz ? ui(lang, "metaGeoInvalid") : ui(lang, "metaGeoHint")}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}
