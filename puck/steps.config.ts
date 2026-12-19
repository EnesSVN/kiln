import type { ComponentConfig } from "@puckeditor/core";
import { Steps, type StepsProps } from "@/blocks/Steps/Steps";
import { AnchorField } from "./fields/AnchorField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";

/** Field definitions only. The component is under blocks/ and knows nothing about Puck. DOES NOT GO INTO THE ZIP. */
export const stepsConfig: ComponentConfig<StepsProps> = {
  label: "Adımlar",
  fields: {
    title: { type: "text", label: "Bölüm başlığı" },
    subtitle: { type: "textarea", label: "Bölüm açıklaması" },
    items: {
      type: "array",
      label: "Adımlar",
      arrayFields: {
        title: { type: "text", label: "Başlık" },
        text: { type: "textarea", label: "Açıklama" },
      },
      defaultItemProps: { title: "Next step", text: "What happens in this step." },
      getItemSummary: (item) => item.title || "Adım",
    },
    layout: {
      type: "radio",
      label: "Düzen",
      options: [
        { label: "Yan yana", value: "grid" },
        { label: "Zaman çizelgesi", value: "timeline" },
      ],
    },
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveNumberField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    anchorId: "process",
    title: "How it works",
    items: [
      { title: "Get in touch", text: "Tell us what you need. We reply within a day." },
      { title: "Plan", text: "We agree on scope, price and a date in writing." },
      { title: "Deliver", text: "We do the work and walk you through the result." },
    ],
    layout: "grid",
    animation: { ...DEFAULT_ANIMATION, type: "slide-up", duration: 600, stagger: 90 },
  },
  render: Steps,
};
