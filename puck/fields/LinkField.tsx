import { FieldLabel, type CustomFieldRender, createUsePuck } from "@puckeditor/core";

const usePuck = createUsePuck();
import { useId } from "react";
import { alan } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { useSayfalar } from "@/lib/pages-store";

/**
 * Bağlantı alanı — sitedeki sayfaları ve bölüm kimliklerini önerir.
 *
 * Ölü çapaların hepsi buradan çıkıyordu: nav ve footer bağlantıları serbest
 * metindi, kullanıcı "#hizmetler" yazıyor ama bölüme o kimliği vermeyi
 * unutuyordu. Artık alan açık sayfadaki kimlikleri, öteki sayfaları
 * ("/hakkimizda") ve onların bölümlerini ("/surec#sss") listeliyor; yazılan
 * adres hiçbir sayfayla ya da bölümle eşleşmiyorsa altında uyarı çıkıyor.
 *
 * Açık sayfanın kimlikleri Puck'ın canlı verisinden, ötekiler sayfa
 * deposundan (lib/pages-store.ts) okunuyor: kullanıcı bu sayfada bir bölüme
 * kimlik verdiği anda öneri listesine düşsün.
 *
 * <datalist> seçim ZORUNLU KILMAZ: dış adres (https://, tel:, mailto:)
 * yazmak hâlâ serbest.
 */
const control =
  "w-full rounded border border-[#c3c8ce] bg-white px-2 py-1.5 text-[13px] text-[#181818] outline-none focus:border-[#181818]";
const uyari = "mt-1 rounded bg-[#fdf3e7] px-2 py-1 text-[11px] leading-snug text-[#7a4a12]";
const ipucu = "mt-1 text-[11px] leading-snug text-[#8b949e]";

export const LinkField: CustomFieldRender<string | undefined> = ({
  field,
  value,
  onChange,
  readOnly,
}) => {
  const lang = useLang();
  const listeId = useId();
  const icerik = usePuck((s) => s.appState.data.content);
  const selectedItem = usePuck((s) => s.selectedItem);
  const { aktif, sayfalar, ortaklar } = useSayfalar();
  const href = value ?? "";

  const buradakiler = [
    ...new Set(
      (icerik ?? [])
        .map((item) => (item.props as { anchorId?: string }).anchorId)
        .filter((a): a is string => !!a && a.trim().length > 0),
    ),
  ].sort();

  // Öteki sayfalar ve bölümleri. Ana sayfanın bölümleri "/#x".
  const digerleri = sayfalar.filter((s) => s.slug !== aktif);
  const oneriler = [
    ...buradakiler.map((a) => `#${a}`),
    ...digerleri.flatMap((s) => [
      s.yol,
      ...s.capalar.map((a) => (s.yol === "/" ? `/#${a}` : `${s.yol}#${a}`)),
    ]),
  ];

  /** Yazılan adres neye gidiyor; gitmiyorsa uyarı metni. */
  const sorun = (() => {
    if (href.startsWith("#") && href.length > 1) {
      return buradakiler.includes(href.slice(1)) ? null : alan(lang, "linkUnknownAnchor", { id: href });
    }
    if (!href.startsWith("/") || href.startsWith("//") || !sayfalar.length) return null;
    const [adres, capa] = href.split("#");
    const yol = adres.split("?")[0].replace(/(.)\/$/, "$1");
    const hedef = sayfalar.find((s) => s.yol === yol);
    // Dosyalar (/images/x.webp, /belge.pdf) sayfa değil; onlara karışmıyoruz.
    if (!hedef) return /\.[a-z0-9]{2,5}$/i.test(yol) ? null : alan(lang, "linkUnknownPage", { path: yol });
    if (!capa) return null;
    const capalar = hedef.slug === aktif ? buradakiler : hedef.capalar;
    return capalar.includes(capa)
      ? null
      : alan(lang, "linkUnknownPageAnchor", { id: `#${capa}`, page: hedef.title });
  })();

  /*
    Her sayfada görünen blok (üst menü, alt bilgi) "#iletisim" derse
    bağlantı yalnızca bu sayfada çalışır; öteki sayfalarda aynı kimlik
    yoksa tıklanınca bir şey olmaz. "/#iletisim" her yerden gider.
  */
  const ortak =
    !!selectedItem && ortaklar.includes(selectedItem.props.id as string) && sayfalar.length > 1;
  const ortakUyarisi =
    ortak && href.startsWith("#") && href.length > 1 && !sorun
      ? alan(lang, "linkSharedAnchor", {
          to: aktif === "" ? `/${href}` : `${sayfalar.find((s) => s.slug === aktif)?.yol ?? ""}${href}`,
        })
      : null;

  return (
    <FieldLabel label={field.label ?? "Link"}>
      <input
        className={control}
        type="text"
        list={oneriler.length ? listeId : undefined}
        disabled={readOnly}
        value={href}
        placeholder={alan(lang, "linkPlaceholder")}
        spellCheck={false}
        onChange={(e) => onChange(e.currentTarget.value)}
      />
      {oneriler.length ? (
        <datalist id={listeId}>
          {oneriler.map((o) => (
            <option key={o} value={o} />
          ))}
        </datalist>
      ) : null}

      {sorun ? (
        <p className={uyari}>{sorun}</p>
      ) : ortakUyarisi ? (
        <p className={uyari}>{ortakUyarisi}</p>
      ) : (
        <p className={ipucu}>
          {digerleri.length
            ? alan(lang, "linkHintPages", { count: buradakiler.length, pages: digerleri.length })
            : buradakiler.length
              ? alan(lang, "linkHint", { count: buradakiler.length })
              : alan(lang, "linkHintEmpty")}
        </p>
      )}
    </FieldLabel>
  );
};
