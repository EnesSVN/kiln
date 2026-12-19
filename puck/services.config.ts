import type { ComponentConfig } from "@puckeditor/core";
import { Services, type ServicesProps } from "@/blocks/Services/Services";
import { AnchorField } from "./fields/AnchorField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";

/** Field definitions only. The component is under blocks/ and knows nothing about Puck. DOES NOT GO INTO THE ZIP. */
export const servicesConfig: ComponentConfig<ServicesProps> = {
  label: "Hizmetler",
  fields: {
    title: { type: "text", label: "Bölüm başlığı" },
    subtitle: { type: "textarea", label: "Bölüm açıklaması" },
    items: {
      type: "array",
      label: "Kartlar",
      arrayFields: {
        icon: {
          type: "select",
          label: "İkon",
          options: [
            { label: "Onay", value: "check" },
            { label: "Kalkan", value: "shield" },
            { label: "Saat", value: "clock" },
            { label: "Anahtar", value: "key" },
            { label: "Telefon", value: "phone" },
            { label: "Kamyon", value: "truck" },
            { label: "Ev", value: "home" },
            { label: "Yıldız", value: "star" },
          ],
        },
        title: { type: "text", label: "Başlık" },
        text: { type: "textarea", label: "Açıklama" },
        href: { type: "text", label: "Bağlantı (boşsa kart tıklanmaz)" },
      },
      defaultItemProps: { icon: "check", title: "New service", text: "One or two sentences about this service.", href: "" },
      getItemSummary: (item) => item.title || "Hizmet",
    },
    columns: {
      type: "radio",
      label: "Sütun sayısı",
      options: [
        { label: "3'lü", value: 3 },
        { label: "4'lü", value: 4 },
      ],
    },
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveNumberField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    anchorId: "services",
    title: "What we do",
    items: [
      { icon: "shield", title: "Service name", text: "One or two sentences about this service." },
      { icon: "clock", title: "Service name", text: "One or two sentences about this service." },
      { icon: "key", title: "Service name", text: "One or two sentences about this service." },
    ],
    columns: 3,
    animation: { ...DEFAULT_ANIMATION, type: "slide-up", duration: 600, stagger: 90 },
  },
  render: Services,
};
