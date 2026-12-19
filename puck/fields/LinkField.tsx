import { FieldLabel, type CustomFieldRender, createUsePuck } from "@puckeditor/core";

const usePuck = createUsePuck();
import { useId } from "react";
import { fieldText } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { usePages } from "@/lib/pages-store";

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
const warnings = "mt-1 rounded bg-[#fdf3e7] px-2 py-1 text-[11px] leading-snug text-[#7a4a12]";
const hint = "mt-1 text-[11px] leading-snug text-[#8b949e]";

export const LinkField: CustomFieldRender<string | undefined> = ({
  field,
  value,
  onChange,
  readOnly,
}) => {
  const lang = useLang();
  const listId = useId();
  const content = usePuck((s) => s.appState.data.content);
  const selectedItem = usePuck((s) => s.selectedItem);
  const { active, pages, sharedIds } = usePages();
  const href = value ?? "";

  const localAnchors = [
    ...new Set(
      (content ?? [])
        .map((item) => (item.props as { anchorId?: string }).anchorId)
        .filter((a): a is string => !!a && a.trim().length > 0),
    ),
  ].sort();

  // Öteki sayfalar ve bölümleri. Ana sayfanın bölümleri "/#x".
  const others = pages.filter((s) => s.slug !== active);
  const suggestions = [
    ...localAnchors.map((a) => `#${a}`),
    ...others.flatMap((s) => [
      s.path,
      ...s.anchors.map((a) => (s.path === "/" ? `/#${a}` : `${s.path}#${a}`)),
    ]),
  ];

  /** Yazılan adres neye gidiyor; gitmiyorsa uyarı metni. */
  const issue = (() => {
    if (href.startsWith("#") && href.length > 1) {
      return localAnchors.includes(href.slice(1)) ? null : fieldText(lang, "linkUnknownAnchor", { id: href });
    }
    if (!href.startsWith("/") || href.startsWith("//") || !pages.length) return null;
    const [rawPath, anchor] = href.split("#");
    const path = rawPath.split("?")[0].replace(/(.)\/$/, "$1");
    const target = pages.find((s) => s.path === path);
    // Dosyalar (/images/x.webp, /belge.pdf) sayfa değil; onlara karışmıyoruz.
    if (!target) return /\.[a-z0-9]{2,5}$/i.test(path) ? null : fieldText(lang, "linkUnknownPage", { path: path });
    if (!anchor) return null;
    const anchors = target.slug === active ? localAnchors : target.anchors;
    return anchors.includes(anchor)
      ? null
      : fieldText(lang, "linkUnknownPageAnchor", { id: `#${anchor}`, page: target.title });
  })();

  /*
    Her sayfada görünen blok (üst menü, alt bilgi) "#iletisim" derse
    bağlantı yalnızca bu sayfada çalışır; öteki sayfalarda aynı kimlik
    yoksa tıklanınca bir şey olmaz. "/#iletisim" her yerden gider.
  */
  const shared =
    !!selectedItem && sharedIds.includes(selectedItem.props.id as string) && pages.length > 1;
  const sharedWarning =
    shared && href.startsWith("#") && href.length > 1 && !issue
      ? fieldText(lang, "linkSharedAnchor", {
          to: active === "" ? `/${href}` : `${pages.find((s) => s.slug === active)?.path ?? ""}${href}`,
        })
      : null;

  return (
    <FieldLabel label={field.label ?? "Link"}>
      <input
        className={control}
        type="text"
        list={suggestions.length ? listId : undefined}
        disabled={readOnly}
        value={href}
        placeholder={fieldText(lang, "linkPlaceholder")}
        spellCheck={false}
        onChange={(e) => onChange(e.currentTarget.value)}
      />
      {suggestions.length ? (
        <datalist id={listId}>
          {suggestions.map((o) => (
            <option key={o} value={o} />
          ))}
        </datalist>
      ) : null}

      {issue ? (
        <p className={warnings}>{issue}</p>
      ) : sharedWarning ? (
        <p className={warnings}>{sharedWarning}</p>
      ) : (
        <p className={hint}>
          {others.length
            ? fieldText(lang, "linkHintPages", { count: localAnchors.length, pages: others.length })
            : localAnchors.length
              ? fieldText(lang, "linkHint", { count: localAnchors.length })
              : fieldText(lang, "linkHintEmpty")}
        </p>
      )}
    </FieldLabel>
  );
};
