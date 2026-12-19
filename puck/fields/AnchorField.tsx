import { FieldLabel, type CustomFieldRender, createUsePuck } from "@puckeditor/core";

const usePuck = createUsePuck();
import { useState } from "react";
import { fieldText } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { slugBase } from "@/lib/pages-core.mjs";

/**
 * Section id — an in-page anchor target (#hizmetler).
 *
 * Turns the typed text into a slug automatically: Turkish characters are
 * simplified, accents dropped, spaces turned into hyphens (the rule lives
 * in lib/pages-core.mjs, the same as for page addresses). The user types
 * "Hizmetler", the field stores "hizmetler" and shows it below as
 * "#hizmetler".
 *
 * Two silent bugs are caught here:
 *  · if only symbols/emoji were typed, the slug stayed empty and the id was
 *    never rendered
 *  · if two blocks used the same id, the browser went to the first one, and
 *    links meant for the other quietly landed in the wrong place
 */
export function slugify(value: string): string {
  return slugWhileTyping(value).replace(/-+$/, "");
}

/**
 * The form shown while typing: a trailing hyphen is NOT REMOVED. When a
 * full slugify ran on every key, typing "a b" gave "ab" — the space turned
 * into a hyphen and was removed at once, and the next letter joined on.
 * The stored value is still slugified.
 */
export function slugWhileTyping(value: string): string {
  return slugBase(value).replace(/^-+/, "");
}

const control =
  "w-full rounded border border-[#c3c8ce] bg-white px-2 py-1.5 text-[13px] text-[#181818] outline-none focus:border-[#181818]";
const warnings = "mt-1 rounded bg-[#fdf3e7] px-2 py-1 text-[11px] leading-snug text-[#7a4a12]";

export const AnchorField: CustomFieldRender<string | undefined> = ({
  field,
  value,
  onChange,
  readOnly,
}) => {
  const lang = useLang();
  const content = usePuck((s) => s.appState.data.content);
  const selectedItem = usePuck((s) => s.selectedItem);
  const slug = value ?? "";
  // The raw text the user typed: when "###" or only emoji was entered the
  // slug stayed empty and the id was never rendered — don't let it be silent.
  const [raw, setHam] = useState("");
  const invalid = raw.trim().length > 0 && slug.length === 0;
  // The text shown in the box. It may differ from the stored value only by a
  // trailing hyphen; if the value changed from outside (undo, another block),
  // the draft is dropped.
  const [draft, setDraft] = useState<string | null>(null);
  const displayed = draft !== null && slugify(draft) === slug ? draft : slug;

  // Is there ANOTHER block using the same id?
  const conflict =
    !!slug &&
    (content ?? []).some((item) => {
      const props = item.props as { id?: string; anchorId?: string };
      const isSelf = props.id === (selectedItem?.props as { id?: string } | undefined)?.id;
      return !isSelf && props.anchorId === slug;
    });

  return (
    <FieldLabel label={field.label ?? "Section id"}>
      <input
        className={control}
        type="text"
        disabled={readOnly}
        value={displayed}
        placeholder={fieldText(lang, "anchorPlaceholder")}
        spellCheck={false}
        onChange={(e) => {
          setHam(e.currentTarget.value);
          setDraft(slugWhileTyping(e.currentTarget.value));
          onChange(slugify(e.currentTarget.value));
        }}
        // When leaving the field the trailing hyphen goes too: the box shows the stored value.
        onBlur={() => setDraft(null)}
      />
      <p className="mt-1 text-[11px] leading-snug text-[#8b949e]">
        {slug
          ? fieldText(lang, "anchorHintSet", { slug: `#${slug}` })
          : fieldText(lang, "anchorHintEmpty")}
      </p>
      {invalid ? (
        <p className={warnings}>{fieldText(lang, "anchorInvalid", { raw: raw.slice(0, 20) })}</p>
      ) : null}
      {conflict ? <p className={warnings}>{fieldText(lang, "anchorDuplicate")}</p> : null}
    </FieldLabel>
  );
};
