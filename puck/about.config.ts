import type { ComponentConfig } from "@puckeditor/core";
import { About, type AboutProps } from "@/blocks/About/About";
import { ImageField } from "./fields/ImageField";
import { AnchorField } from "./fields/AnchorField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";

/** Field definitions only. The component is under blocks/ and knows nothing about Puck. DOES NOT GO INTO THE ZIP. */
export const aboutConfig: ComponentConfig<AboutProps> = {
  label: "Hakkımızda",
  fields: {
    eyebrow: { type: "text", label: "Üst etiket" },
    title: { type: "text", label: "Başlık" },
    text: { type: "textarea", label: "Metin" },
    image: { type: "custom", label: "Görsel (4/5)", render: ImageField },
    imagePosition: {
      type: "radio",
      label: "Görselin yeri",
      options: [
        { label: "Solda", value: "left" },
        { label: "Sağda", value: "right" },
      ],
    },
    cta: {
      type: "object",
      label: "Buton",
      objectFields: {
        label: { type: "text", label: "Buton metni (boşsa çıkmaz)" },
        href: { type: "text", label: "Bağlantı" },
      },
    },
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveNumberField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    anchorId: "about",
    eyebrow: "About us",
    title: "Who we are",
    text: "Tell your story in a few sentences: when you started, what you do best and who you work for.\n\nA second paragraph can say what makes working with you different.",
    image: { src: "", alt: "" },
    imagePosition: "right",
    cta: { label: "", href: "#contact" },
    animation: { ...DEFAULT_ANIMATION, type: "slide-up", duration: 600 },
  },
  render: About,
};
