import type { ComponentConfig } from "@puckeditor/core";
import { Location, type LocationProps } from "@/blocks/Location/Location";
import { AnchorField } from "./fields/AnchorField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";

/** Field definitions only. The component is under blocks/ and knows nothing about Puck. DOES NOT GO INTO THE ZIP. */
export const locationConfig: ComponentConfig<LocationProps> = {
  label: "Saatler ve konum",
  fields: {
    title: { type: "text", label: "Bölüm başlığı" },
    subtitle: { type: "textarea", label: "Bölüm açıklaması" },
    address: { type: "textarea", label: "Adres" },
    phone: { type: "text", label: "Telefon" },
    email: { type: "text", label: "E-posta" },
    hours: {
      type: "array",
      label: "Çalışma saatleri",
      arrayFields: {
        day: { type: "text", label: "Gün" },
        time: { type: "text", label: "Saat aralığı" },
      },
      defaultItemProps: { day: "Day", time: "09:00–18:00" },
      getItemSummary: (item) => item.day || "Gün",
    },
    directions: {
      type: "object",
      label: "Yol tarifi butonu",
      objectFields: {
        label: { type: "text", label: "Buton metni (boşsa çıkmaz)" },
        href: { type: "text", label: "Bağlantı" },
      },
    },
    mapEmbedUrl: { type: "text", label: "Harita gömme adresi (boşsa harita çıkmaz)" },
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveNumberField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    anchorId: "location",
    title: "Opening hours",
    address: "Street and number\nDistrict, City",
    hours: [
      { day: "Monday–Friday", time: "09:00–18:00" },
      { day: "Saturday", time: "10:00–16:00" },
      { day: "Sunday", time: "Closed" },
    ],
    directions: { label: "", href: "" },
    mapEmbedUrl: "",
    animation: { ...DEFAULT_ANIMATION, type: "slide-up", duration: 600 },
  },
  render: Location,
};
