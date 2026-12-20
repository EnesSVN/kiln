import type { ComponentConfig } from "@puckeditor/core";
import { Features, type FeaturesProps } from "@/blocks/Features/Features";
import { AnchorField } from "./fields/AnchorField";
import { ImageField } from "./fields/ImageField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";
import { imageRatioField } from "./image-options.config";

/** Field definitions only. The component is under blocks/ and knows nothing about Puck. DOES NOT GO INTO THE ZIP. */
export const featuresConfig: ComponentConfig<FeaturesProps> = {
  label: "Özellikler",
  fields: {
    title: { type: "text", label: "Bölüm başlığı" },
    subtitle: { type: "textarea", label: "Bölüm açıklaması" },
    items: {
      type: "array",
      label: "Şeritler",
      arrayFields: {
        title: { type: "text", label: "Başlık" },
        text: { type: "textarea", label: "Açıklama" },
        image: { type: "custom", label: "Görsel", render: ImageField },
      },
      defaultItemProps: {
        title: "New feature",
        text: "Describe this feature in a sentence or two.",
        image: { src: "", alt: "" },
      },
      getItemSummary: (item) => item.title || "Şerit",
    },
    imagePosition: {
      type: "select",
      label: "Görsellerin yeri",
      options: [
        { label: "Sırayla", value: "alternate" },
        { label: "Solda", value: "left" },
        { label: "Sağda", value: "right" },
      ],
    },
    imageRatio: imageRatioField("4/3"),
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveNumberField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    anchorId: "features",
    title: "What we offer",
    items: [
      {
        title: "Feature title",
        text: "Describe this feature in a sentence or two.",
        image: { src: "", alt: "" },
      },
    ],
    animation: { ...DEFAULT_ANIMATION, type: "slide-up", duration: 600, stagger: 90 },
  },
  render: Features,
};
