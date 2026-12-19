import type { ComponentConfig } from "@puckeditor/core";
import { Comparison, type ComparisonProps } from "@/blocks/Comparison/Comparison";
import { AnchorField } from "./fields/AnchorField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";

/** Field definitions only. The component is under blocks/ and knows nothing about Puck. DOES NOT GO INTO THE ZIP. */
export const comparisonConfig: ComponentConfig<ComparisonProps> = {
  label: "Karşılaştırma tablosu",
  fields: {
    title: { type: "text", label: "Bölüm başlığı" },
    subtitle: { type: "textarea", label: "Bölüm açıklaması" },
    plans: {
      type: "array",
      label: "Sütunlar",
      arrayFields: {
        name: { type: "text", label: "Sütun adı" },
        featured: {
          type: "radio",
          label: "Vurgula",
          options: [
            { label: "Evet", value: true },
            { label: "Hayır", value: false },
          ],
        },
      },
      defaultItemProps: { name: "Plan", featured: false },
      getItemSummary: (item) => item.name || "Sütun",
    },
    rows: {
      type: "array",
      label: "Satırlar",
      arrayFields: {
        label: { type: "text", label: "Özellik" },
        values: { type: "textarea", label: "Değerler (her satır bir sütun; ✓ ya da -)" },
      },
      defaultItemProps: { label: "Feature", values: "✓\n✓\n-" },
      getItemSummary: (item) => item.label || "Satır",
    },
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveNumberField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    anchorId: "compare",
    title: "Compare plans",
    plans: [
      { name: "Starter", featured: false },
      { name: "Pro", featured: true },
      { name: "Custom", featured: false },
    ],
    rows: [
      { label: "Projects", values: "1\nUnlimited\nUnlimited" },
      { label: "Email support", values: "✓\n✓\n✓" },
      { label: "Custom domain", values: "-\n✓\n✓" },
      { label: "Dedicated contact", values: "-\n-\n✓" },
    ],
    animation: { ...DEFAULT_ANIMATION, type: "slide-up", duration: 600 },
  },
  render: Comparison,
};
