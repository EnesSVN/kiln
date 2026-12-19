import type { ComponentConfig } from "@puckeditor/core";
import { BeforeAfter, type BeforeAfterProps } from "@/blocks/BeforeAfter/BeforeAfter";
import { AnchorField } from "./fields/AnchorField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ImageField } from "./fields/ImageField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";

/** Field definitions only. The component is under blocks/ and knows nothing about Puck. DOES NOT GO INTO THE ZIP. */
export const beforeAfterConfig: ComponentConfig<BeforeAfterProps> = {
  label: "Önce ve sonra",
  fields: {
    title: { type: "text", label: "Başlık" },
    subtitle: { type: "textarea", label: "Alt başlık" },
    before: { type: "custom", label: "Önceki görsel", render: ImageField },
    after: { type: "custom", label: "Sonraki görsel", render: ImageField },
    beforeLabel: { type: "text", label: "Önceki görselin etiketi" },
    afterLabel: { type: "text", label: "Sonraki görselin etiketi" },
    start: { type: "number", label: "Ayracın ilk yeri (%)", min: 0, max: 100 },
    ratio: {
      type: "radio",
      label: "Oran",
      options: [
        { label: "Geniş (16/9)", value: "16/9" },
        { label: "Klasik (4/3)", value: "4/3" },
        { label: "Kare", value: "1/1" },
      ],
    },
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveNumberField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    anchorId: "",
    title: "Before and after",
    subtitle: "Drag the handle to compare.",
    before: { src: "", alt: "" },
    after: { src: "", alt: "" },
    beforeLabel: "Before",
    afterLabel: "After",
    start: 50,
    ratio: "4/3",
    animation: { ...DEFAULT_ANIMATION, type: "fade", duration: 600 },
  },
  render: BeforeAfter,
};
