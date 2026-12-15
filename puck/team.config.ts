import type { ComponentConfig } from "@puckeditor/core";
import { Team, type TeamProps } from "@/blocks/Team/Team";
import { AnchorField } from "./fields/AnchorField";
import { ImageField } from "./fields/ImageField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";

/** Sadece alan tanımları. Bileşen blocks/ altında ve Puck'ı bilmiyor. ZIP'E GİTMEZ. */
export const teamConfig: ComponentConfig<TeamProps> = {
  label: "Ekip",
  fields: {
    title: { type: "text", label: "Bölüm başlığı" },
    subtitle: { type: "textarea", label: "Bölüm açıklaması" },
    members: {
      type: "array",
      label: "Kişiler",
      arrayFields: {
        name: { type: "text", label: "İsim" },
        role: { type: "text", label: "Görev" },
        bio: { type: "textarea", label: "Kısa tanıtım" },
        image: { type: "custom", label: "Portre (1/1)", render: ImageField },
      },
      defaultItemProps: { name: "Name Surname", role: "Role", bio: "", image: { src: "", alt: "" } },
      getItemSummary: (item) => item.name || "Kişi",
    },
    columns: {
      type: "radio",
      label: "Sütun sayısı",
      options: [
        { label: "3", value: 3 },
        { label: "4", value: 4 },
      ],
    },
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveNumberField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    anchorId: "team",
    title: "Meet the team",
    members: [
      { name: "Name Surname", role: "Role", bio: "", image: { src: "", alt: "" } },
      { name: "Name Surname", role: "Role", bio: "", image: { src: "", alt: "" } },
      { name: "Name Surname", role: "Role", bio: "", image: { src: "", alt: "" } },
    ],
    columns: 4,
    animation: { ...DEFAULT_ANIMATION, type: "slide-up", duration: 600, stagger: 90 },
  },
  render: Team,
};
