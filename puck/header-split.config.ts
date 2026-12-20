import type { ComponentConfig } from "@puckeditor/core";
import { HeaderSplit, type HeaderSplitProps } from "@/blocks/Header/HeaderSplit";
import { AnchorField } from "./fields/AnchorField";
import { NamedImageField } from "./fields/ImageField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ResponsiveBandField } from "./fields/ResponsiveNumberField";

/** Field definitions only. The component is under blocks/ and knows nothing about Puck. DOES NOT GO INTO THE ZIP. */
export const headerSplitConfig: ComponentConfig<HeaderSplitProps> = {
  label: "Düğmeli menü",
  fields: {
    logo: { type: "text", label: "Logo metni" },
    logoImage: { type: "custom", label: "Logo görseli", render: NamedImageField },
    logoHeight: { type: "number", label: "Logo yüksekliği (px)", min: 16, max: 160 },
    logoText: {
      type: "radio",
      label: "Görselin yanında yazı",
      options: [
        { label: "Gizle", value: false },
        { label: "Göster", value: true },
      ],
    },
    links: {
      type: "array",
      label: "Menü bağlantıları",
      arrayFields: {
        label: { type: "text", label: "Etiket" },
        href: { type: "text", label: "Bağlantı" },
      },
      defaultItemProps: { label: "New link", href: "#contact" },
      getItemSummary: (item) => item.label || "Bağlantı",
    },
    cta: {
      type: "object",
      label: "Buton",
      objectFields: {
        label: { type: "text", label: "Buton metni (boşsa buton çıkmaz)" },
        href: { type: "text", label: "Bağlantı" },
      },
    },
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveBandField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    logo: "Your company",
    links: [
      { label: "Services", href: "#services" },
      { label: "Testimonials", href: "#testimonials" },
    ],
    cta: { label: "Get a quote", href: "#contact" },
    animation: { ...DEFAULT_ANIMATION, type: "fade", trigger: "load", duration: 400 },
  },
  render: HeaderSplit,
};
