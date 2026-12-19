import { FieldLabel, type CustomFieldRender, createUsePuck } from "@puckeditor/core";

const usePuck = createUsePuck();
import { useId } from "react";
import { fieldText } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { usePages } from "@/lib/pages-store";

/**
 * Link field — suggests the site's pages and section ids.
 *
 * All the dead anchors came from here: nav and footer links were free
 * text, the user typed "#hizmetler" but forgot to give the section that
 * id. Now the field lists the ids on the open page, the other pages
 * ("/hakkimizda") and their sections ("/surec#sss"); if the typed address
 * matches no page or section, a warning shows below it.
 *
 * The open page's ids are read from Puck's live data, the others from the
 * pages store (lib/pages-store.ts): as soon as the user gives a section on
 * this page an id, it lands in the suggestion list.
 *
 * <datalist> DOES NOT FORCE a choice: typing an outside address (https://,
 * tel:, mailto:) is still free.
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

  // The other pages and their sections. The home page's sections are "/#x".
  const others = pages.filter((s) => s.slug !== active);
  const suggestions = [
    ...localAnchors.map((a) => `#${a}`),
    ...others.flatMap((s) => [
      s.path,
      ...s.anchors.map((a) => (s.path === "/" ? `/#${a}` : `${s.path}#${a}`)),
    ]),
  ];

  /** Where the typed address goes; the warning text if it goes nowhere. */
  const issue = (() => {
    if (href.startsWith("#") && href.length > 1) {
      return localAnchors.includes(href.slice(1)) ? null : fieldText(lang, "linkUnknownAnchor", { id: href });
    }
    if (!href.startsWith("/") || href.startsWith("//") || !pages.length) return null;
    const [rawPath, anchor] = href.split("#");
    const path = rawPath.split("?")[0].replace(/(.)\/$/, "$1");
    const target = pages.find((s) => s.path === path);
    // Files (/images/x.webp, /belge.pdf) are not pages; we leave them alone.
    if (!target) return /\.[a-z0-9]{2,5}$/i.test(path) ? null : fieldText(lang, "linkUnknownPage", { path: path });
    if (!anchor) return null;
    const anchors = target.slug === active ? localAnchors : target.anchors;
    return anchors.includes(anchor)
      ? null
      : fieldText(lang, "linkUnknownPageAnchor", { id: `#${anchor}`, page: target.title });
  })();

  /*
    If a block shown on every page (top menu, footer) says "#iletisim", the
    link works only on this page; on other pages, without the same id,
    clicking does nothing. "/#iletisim" works from everywhere.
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
