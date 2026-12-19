import type { ComponentConfig } from "@puckeditor/core";
import { Pricing, type PricingProps } from "@/blocks/Pricing/Pricing";
import { AnchorField } from "./fields/AnchorField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";

/** Field definitions only. The component is under blocks/ and knows nothing about Puck. DOES NOT GO INTO THE ZIP. */
export const pricingConfig: ComponentConfig<PricingProps> = {
  label: "Fiyatlar",
  fields: {
    title: { type: "text", label: "Bölüm başlığı" },
    subtitle: { type: "textarea", label: "Bölüm açıklaması" },
    plans: {
      type: "array",
      label: "Paketler",
      arrayFields: {
        name: { type: "text", label: "Paket adı" },
        price: { type: "text", label: "Fiyat" },
        period: { type: "text", label: "Dönem (/ay gibi)" },
        description: { type: "textarea", label: "Açıklama" },
        features: { type: "textarea", label: "Maddeler (her satır bir madde)" },
        badge: { type: "text", label: "Rozet (doluysa öne çıkar)" },
        cta: {
          type: "object",
          label: "Buton",
          objectFields: {
            label: { type: "text", label: "Buton metni (boşsa çıkmaz)" },
            href: { type: "text", label: "Bağlantı" },
          },
        },
      },
      defaultItemProps: {
        name: "Plan",
        price: "$0",
        period: "/month",
        description: "",
        features: "First feature\nSecond feature",
        badge: "",
        cta: { label: "Get started", href: "#contact" },
      },
      getItemSummary: (item) => item.name || "Paket",
    },
    columns: {
      type: "radio",
      label: "Sütun sayısı",
      options: [
        { label: "2", value: 2 },
        { label: "3", value: 3 },
        { label: "4", value: 4 },
      ],
    },
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveNumberField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    anchorId: "pricing",
    title: "Pricing",
    plans: [
      {
        name: "Starter",
        price: "$19",
        period: "/month",
        description: "For trying things out.",
        features: "One project\nEmail support",
        cta: { label: "Get started", href: "#contact" },
      },
      {
        name: "Pro",
        price: "$49",
        period: "/month",
        description: "For growing teams.",
        features: "Unlimited projects\nPriority support\nCustom domain",
        badge: "Popular",
        cta: { label: "Get started", href: "#contact" },
      },
      {
        name: "Custom",
        price: "Let's talk",
        description: "For larger needs.",
        features: "Everything in Pro\nDedicated contact",
        cta: { label: "Contact us", href: "#contact" },
      },
    ],
    columns: 3,
    animation: { ...DEFAULT_ANIMATION, type: "slide-up", duration: 600, stagger: 90 },
  },
  render: Pricing,
};
