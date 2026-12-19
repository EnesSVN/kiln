import type { ComponentConfig } from "@puckeditor/core";
import { Stats, type StatsProps } from "@/blocks/Stats/Stats";
import { AnchorField } from "./fields/AnchorField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";

/** Field definitions only. The component is under blocks/ and knows nothing about Puck. DOES NOT GO INTO THE ZIP. */
export const statsConfig: ComponentConfig<StatsProps> = {
  label: "İstatistikler",
  fields: {
    title: { type: "text", label: "Bölüm başlığı" },
    subtitle: { type: "textarea", label: "Bölüm açıklaması" },
    items: {
      type: "array",
      label: "Rakamlar",
      arrayFields: {
        value: { type: "text", label: "Rakam (1.200+ gibi)" },
        label: { type: "text", label: "Etiket" },
        text: { type: "textarea", label: "Açıklama" },
      },
      defaultItemProps: { value: "100+", label: "Label", text: "" },
      getItemSummary: (item) => [item.value, item.label].filter(Boolean).join(" ") || "Rakam",
    },
    columns: {
      type: "radio",
      label: "Sütun sayısı",
      options: [
        { label: "2", value: 2 },
        { label: "3", value: 3 },
        { label: "4", value: 4 },
      ],
    },
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveNumberField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    anchorId: "stats",
    title: "",
    items: [
      { value: "12", label: "Years in business" },
      { value: "1,200+", label: "Projects delivered" },
      { value: "98%", label: "Happy clients" },
      { value: "24h", label: "Average reply time" },
    ],
    columns: 4,
    animation: { ...DEFAULT_ANIMATION, type: "slide-up", duration: 600, stagger: 90 },
  },
  render: Stats,
};
