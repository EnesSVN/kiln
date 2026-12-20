import type { ComponentConfig } from "@puckeditor/core";
import { PriceList, type PriceListProps } from "@/blocks/PriceList/PriceList";
import { AnchorField } from "./fields/AnchorField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";
import { ImageField } from "./fields/ImageField";

/** Field definitions only. The component is under blocks/ and knows nothing about Puck. DOES NOT GO INTO THE ZIP. */
export const priceListConfig: ComponentConfig<PriceListProps> = {
  label: "Menü ve fiyat listesi",
  fields: {
    title: { type: "text", label: "Bölüm başlığı" },
    subtitle: { type: "textarea", label: "Bölüm açıklaması" },
    items: {
      type: "array",
      label: "Kalemler",
      arrayFields: {
        name: { type: "text", label: "Ad" },
        price: { type: "text", label: "Fiyat" },
        description: { type: "textarea", label: "Açıklama" },
        category: { type: "text", label: "Kategori (aynı kategoridekiler bir başlık altında)" },
        image: { type: "custom", label: "Küçük görsel", render: ImageField },
      },
      defaultItemProps: { name: "Item", price: "$10", description: "" },
      getItemSummary: (item) => item.name || "Kalem",
    },
    columns: {
      type: "radio",
      label: "Sütun sayısı",
      options: [
        { label: "1", value: 1 },
        { label: "2", value: 2 },
      ],
    },
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveNumberField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    anchorId: "menu",
    title: "Menu",
    items: [
      { name: "Espresso", price: "$3", description: "" },
      { name: "Flat white", price: "$4.5", description: "Double shot, steamed milk." },
      { name: "Filter coffee", price: "$4", description: "" },
      { name: "Cheesecake", price: "$6", description: "Baked every morning." },
    ],
    columns: 2,
    animation: { ...DEFAULT_ANIMATION, type: "slide-up", duration: 600, stagger: 60 },
  },
  render: PriceList,
};
