import type { ComponentConfig } from "@puckeditor/core";
import { LanguageSwitch, type LanguageSwitchProps } from "@/blocks/LanguageSwitch/LanguageSwitch";
import { ui } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { usePages } from "@/lib/pages-store";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ResponsiveBandField } from "./fields/ResponsiveNumberField";

/**
 * Language switch — field definitions and drawing on the canvas only. DOES
 * NOT GO INTO THE ZIP.
 *
 * The links are not in the block's fields but in the site's pages: in the
 * downloaded project Render produces them from the pages
 * (lib/pages-core.mjs · langLinks). On the canvas the same list
 * comes from the pages store.
 */
function LanguageSwitchOnCanvas(props: LanguageSwitchProps) {
  const { langs } = usePages();
  const lang = useLang();
  if (langs.length < 2) {
    // In the output it renders nothing on a one-language site; if it stayed
    // empty on the canvas too, the user could not see they had added the
    // block.
    return (
      <div className="mx-auto my-3 max-w-xl rounded border border-dashed border-[#c3c8ce] bg-white p-3 text-center text-[13px] leading-relaxed text-[#5c6672]">
        {ui(lang, "languageSwitchMonolingual")}
      </div>
    );
  }
  return <LanguageSwitch {...props} languages={langs} />;
}

export const languageSwitchConfig: ComponentConfig<LanguageSwitchProps> = {
  label: "Dil seçici",
  fields: {
    align: {
      type: "radio",
      label: "Hiza",
      options: [
        { label: "Sol", value: "left" },
        { label: "Orta", value: "center" },
        { label: "Sağ", value: "right" },
      ],
    },
    display: {
      type: "radio",
      label: "Gösterim",
      options: [
        { label: "Dil adları", value: "names" },
        { label: "Kısaltmalar", value: "codes" },
      ],
    },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveBandField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    align: "right",
    display: "names",
    animation: { ...DEFAULT_ANIMATION, type: "none" },
  },
  render: LanguageSwitchOnCanvas,
};
