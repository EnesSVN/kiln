import type { ComponentConfig } from "@puckeditor/core";
import { Contact, type ContactProps } from "@/blocks/Contact/Contact";
import { AnchorField } from "./fields/AnchorField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";

/** Field definitions only. The component is under blocks/ and knows nothing about Puck. DOES NOT GO INTO THE ZIP. */
export const contactConfig: ComponentConfig<ContactProps> = {
  label: "İletişim",
  fields: {
    title: { type: "text", label: "Bölüm başlığı" },
    subtitle: { type: "textarea", label: "Bölüm açıklaması" },
    email: {
      type: "text",
      label: "Formun gideceği e-posta (boşsa iletişim e-postası; ikisi de boşsa form çıkmaz)",
    },
    formAction: {
      type: "text",
      label: "Form gönderim adresi (boşsa e-posta istemcisi açılır)",
    },
    contact: {
      type: "object",
      label: "İletişim bilgileri",
      objectFields: {
        phone: { type: "text", label: "Telefon" },
        email: { type: "text", label: "E-posta" },
        address: { type: "textarea", label: "Adres" },
        hours: { type: "text", label: "Çalışma saatleri" },
      },
    },
    mapEmbedUrl: { type: "text", label: "Harita gömme adresi (boşsa harita çıkmaz)" },
    submitLabel: { type: "text", label: "Gönder butonu metni" },
    formLabels: {
      type: "object",
      label: "Form alan etiketleri",
      objectFields: {
        name: { type: "text", label: "İsim alanı etiketi" },
        phone: { type: "text", label: "Telefon alanı etiketi" },
        message: { type: "text", label: "Mesaj alanı etiketi" },
      },
    },
    extraFields: {
      type: "array",
      label: "Ek form alanları",
      arrayFields: {
        label: { type: "text", label: "Alan adı" },
        key: { type: "text", label: "Gönderilen anahtar (isteğe bağlı)" },
        type: {
          type: "select",
          label: "Alan türü",
          options: [
            { label: "Kısa metin", value: "text" },
            { label: "E-posta", value: "email" },
            { label: "Telefon", value: "tel" },
            { label: "Tarih", value: "date" },
            { label: "Sayı", value: "number" },
            { label: "Uzun metin", value: "textarea" },
          ],
        },
        required: {
          type: "radio",
          label: "Zorunlu mu?",
          options: [
            { label: "Evet", value: true },
            { label: "Hayır", value: false },
          ],
        },
      },
      defaultItemProps: { label: "Email", type: "email", required: false },
      getItemSummary: (item) => item.label || "Alan",
    },
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveNumberField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    anchorId: "contact",
    title: "Contact",
    email: "",
    formAction: "",
    contact: { phone: "", email: "", address: "", hours: "" },
    mapEmbedUrl: "",
    submitLabel: "Send",
    formLabels: { name: "Name", phone: "Phone", message: "Message" },
    animation: { ...DEFAULT_ANIMATION, type: "fade", duration: 500 },
  },
  render: Contact,
};
