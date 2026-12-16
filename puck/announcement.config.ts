import type { ComponentConfig } from "@puckeditor/core";
import { Announcement, type AnnouncementProps } from "@/blocks/Announcement/Announcement";
import { AnchorField } from "./fields/AnchorField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";

/** Sadece alan tanımları. Bileşen blocks/ altında ve Puck'ı bilmiyor. ZIP'E GİTMEZ. */
export const announcementConfig: ComponentConfig<AnnouncementProps> = {
  label: "Duyuru şeridi",
  fields: {
    text: { type: "text", label: "Metin" },
    link: {
      type: "object",
      label: "Bağlantı",
      objectFields: {
        label: { type: "text", label: "Bağlantı metni (boşsa çıkmaz)" },
        href: { type: "text", label: "Bağlantı" },
      },
    },
    tone: {
      type: "radio",
      label: "Renk",
      options: [
        { label: "Vurgu", value: "primary" },
        { label: "Sakin", value: "surface" },
      ],
    },
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveNumberField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    anchorId: "",
    text: "Free consultation all through January.",
    link: { label: "Book now", href: "#contact" },
    tone: "primary",
    animation: { ...DEFAULT_ANIMATION, type: "none" },
  },
  render: Announcement,
};
