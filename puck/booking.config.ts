import type { ComponentConfig } from "@puckeditor/core";
import { Booking, type BookingProps } from "@/blocks/Booking/Booking";
import { AnchorField } from "./fields/AnchorField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";

/** Field definitions only. The component is under blocks/ and knows nothing about Puck. DOES NOT GO INTO THE ZIP. */
export const bookingConfig: ComponentConfig<BookingProps> = {
  label: "Randevu",
  fields: {
    title: { type: "text", label: "Başlık" },
    subtitle: { type: "textarea", label: "Alt başlık" },
    details: {
      type: "array",
      label: "Bilgiler",
      getItemSummary: (item) => [item.label, item.value].filter(Boolean).join(": ") || "Bilgi",
      arrayFields: {
        label: { type: "text", label: "Etiket" },
        value: { type: "text", label: "Değer" },
      },
    },
    button: {
      type: "object",
      label: "Buton",
      objectFields: {
        label: { type: "text", label: "Buton metni (boşsa çıkmaz)" },
        href: { type: "text", label: "Randevu sayfasının adresi" },
      },
    },
    note: { type: "text", label: "Not" },
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveNumberField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    anchorId: "booking",
    title: "Book a visit",
    subtitle: "Pick a time that suits you. We'll show you around and answer your questions.",
    details: [
      { label: "Duration", value: "45 minutes" },
      { label: "Price", value: "Free" },
    ],
    button: { label: "Choose a time", href: "" },
    note: "You'll get a confirmation by email.",
    animation: { ...DEFAULT_ANIMATION, type: "slide-up", duration: 600 },
  },
  render: Booking,
};
