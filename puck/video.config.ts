import type { ComponentConfig } from "@puckeditor/core";
import { Video, type VideoProps } from "@/blocks/Video/Video";
import { ImageField } from "./fields/ImageField";
import { AnchorField } from "./fields/AnchorField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";

/** Field definitions only. The component is under blocks/ and knows nothing about Puck. DOES NOT GO INTO THE ZIP. */
export const videoConfig: ComponentConfig<VideoProps> = {
  label: "Video",
  fields: {
    title: { type: "text", label: "Bölüm başlığı" },
    subtitle: { type: "textarea", label: "Bölüm açıklaması" },
    url: { type: "text", label: "YouTube ya da Vimeo adresi" },
    poster: { type: "custom", label: "Kapak görseli (16/9)", render: ImageField },
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveNumberField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    anchorId: "video",
    title: "See it in action",
    url: "",
    poster: { src: "", alt: "" },
    animation: { ...DEFAULT_ANIMATION, type: "slide-up", duration: 600 },
  },
  render: Video,
};
