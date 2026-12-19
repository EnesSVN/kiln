import type { ComponentConfig } from "@puckeditor/core";
import { LogoStrip, type LogoStripProps } from "@/blocks/LogoStrip/LogoStrip";
import { AnchorField } from "./fields/AnchorField";
import { ImageField } from "./fields/ImageField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ResponsiveBandField } from "./fields/ResponsiveNumberField";

/** Field definitions only. The component is under blocks/ and knows nothing about Puck. DOES NOT GO INTO THE ZIP. */
export const logoStripConfig: ComponentConfig<LogoStripProps> = {
  label: "Logo şeridi",
  fields: {
    title: { type: "text", label: "Üst etiket" },
    logos: {
      type: "array",
      label: "Logolar",
      arrayFields: {
        image: { type: "custom", label: "Logo (alt metni firma adı)", render: ImageField },
        href: { type: "text", label: "Bağlantı (isteğe bağlı)" },
      },
      defaultItemProps: { image: { src: "", alt: "" }, href: "" },
      getItemSummary: (item) => item.image?.alt || "Logo",
    },
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveBandField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    anchorId: "",
    title: "Trusted by",
    logos: [
      { image: { src: "", alt: "Company" } },
      { image: { src: "", alt: "Company" } },
      { image: { src: "", alt: "Company" } },
      { image: { src: "", alt: "Company" } },
    ],
    animation: { ...DEFAULT_ANIMATION, type: "fade", duration: 600, stagger: 60 },
  },
  render: LogoStrip,
};
