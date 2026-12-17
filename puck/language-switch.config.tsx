import type { ComponentConfig } from "@puckeditor/core";
import { LanguageSwitch, type LanguageSwitchProps } from "@/blocks/LanguageSwitch/LanguageSwitch";
import { ui } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { useSayfalar } from "@/lib/pages-store";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ResponsiveBandField } from "./fields/ResponsiveNumberField";

/**
 * Dil seçici — sadece alan tanımları ve tuvalde çizim. ZIP'E GİTMEZ.
 *
 * Bağlantılar bloğun alanlarında değil sitenin sayfalarında: indirilen
 * projede Render bunları sayfalardan üretiyor (lib/pages-core.mjs ·
 * dilBaglantilari). Tuvalde aynı liste sayfalar deposundan geliyor.
 */
function LanguageSwitchTuvalde(props: LanguageSwitchProps) {
  const { diller } = useSayfalar();
  const lang = useLang();
  if (diller.length < 2) {
    // Çıktıda tek dilli sitede hiçbir şey basmıyor; tuvalde de boş kalsaydı
    // kullanıcı bloğu eklediğini göremezdi.
    return (
      <div className="mx-auto my-3 max-w-xl rounded border border-dashed border-[#c3c8ce] bg-white p-3 text-center text-[13px] leading-relaxed text-[#5c6672]">
        {ui(lang, "languageSwitchMonolingual")}
      </div>
    );
  }
  return <LanguageSwitch {...props} languages={diller} />;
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
  render: LanguageSwitchTuvalde,
};
