import { withoutEntryPages } from "@/lib/collections-core.mjs";
import { FieldLabel, type ComponentConfig, type CustomFieldRender } from "@puckeditor/core";
import { CollectionList, type CollectionListProps } from "@/blocks/Collection/CollectionList";
import { collectionCards } from "@/lib/collections";
import { ui } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { usePages } from "@/lib/pages-store";
import { AnchorField } from "./fields/AnchorField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";

/**
 * Collection list — field definitions and the drawing on the canvas only.
 * DOES NOT GO INTO THE ZIP.
 *
 * The entries are not in the block's fields but in the site's collections:
 * in the downloaded project Render builds the cards from the entry files
 * (lib/collections.ts). Puck sees only the open page, so on the canvas the
 * collections are read from the pages store.
 */
function CollectionListOnCanvas(props: CollectionListProps) {
  const { collections } = usePages();
  const lang = useLang();
  const chosen = collections.find((c) => c.name === props.collection);
  if (!chosen) {
    return (
      <div className="mx-auto my-6 max-w-xl rounded border border-dashed border-[#c3c8ce] bg-white p-4 text-center text-[13px] leading-relaxed text-[#5c6672]">
        {ui(lang, collections.length ? "collectionListPick" : "collectionListNone")}
      </div>
    );
  }
  return <CollectionList {...props} cards={collectionCards(withoutEntryPages(chosen ? [chosen] : [])?.[0], props.lang)} />;
}

const control =
  "w-full rounded border border-[#c3c8ce] bg-white px-2 py-1.5 text-[13px] text-[#181818] outline-none focus:border-[#181818]";

/** The collection to show: a choice of the site's collections. */
export const CollectionField: CustomFieldRender<string | undefined> = ({ field, value, onChange, readOnly }) => {
  const { collections } = usePages();
  const lang = useLang();
  return (
    <FieldLabel label={field.label ?? "Collection"}>
      <select className={control} disabled={readOnly} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
        <option value="">{ui(lang, "collectionListChoose")}</option>
        {collections.map((c) => (
          <option key={c.name} value={c.name}>
            {c.label || c.name}
          </option>
        ))}
        {value && !collections.some((c) => c.name === value) ? <option value={value}>{value}</option> : null}
      </select>
    </FieldLabel>
  );
};

export const collectionListConfig: ComponentConfig<CollectionListProps> = {
  label: "Koleksiyon",
  fields: {
    collection: { type: "custom", label: "Koleksiyon", render: CollectionField },
    title: { type: "text", label: "Bölüm başlığı" },
    subtitle: { type: "textarea", label: "Bölüm açıklaması" },
    layout: {
      type: "radio",
      label: "Düzen",
      options: [
        { label: "Kartlar", value: "grid" },
        { label: "Liste", value: "list" },
      ],
    },
    limit: { type: "number", label: "En fazla giriş (0: hepsi)", min: 0, max: 48 },
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveNumberField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    collection: "",
    title: "",
    subtitle: "",
    layout: "grid",
    limit: 0,
    animation: { ...DEFAULT_ANIMATION, type: "slide-up", duration: 600, stagger: 90 },
  },
  render: CollectionListOnCanvas,
};
