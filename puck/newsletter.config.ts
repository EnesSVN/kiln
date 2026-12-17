import type { ComponentConfig } from "@puckeditor/core";
import { Newsletter, type NewsletterProps } from "@/blocks/Newsletter/Newsletter";
import { AnchorField } from "./fields/AnchorField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";

/** Sadece alan tanımları. Bileşen blocks/ altında ve Puck'ı bilmiyor. ZIP'E GİTMEZ. */
export const newsletterConfig: ComponentConfig<NewsletterProps> = {
  label: "Bülten kaydı",
  fields: {
    title: { type: "text", label: "Başlık" },
    subtitle: { type: "textarea", label: "Alt başlık" },
    formAction: { type: "text", label: "Bülten servisinin form adresi (boşsa form çıkmaz)" },
    fieldName: { type: "text", label: "E-posta alanının adı (servis ne istiyorsa)" },
    emailLabel: { type: "text", label: "E-posta kutusunun etiketi" },
    buttonLabel: { type: "text", label: "Buton metni" },
    note: { type: "text", label: "Not" },
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveNumberField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    anchorId: "newsletter",
    title: "Get our news",
    subtitle: "One short email a month. No spam.",
    formAction: "",
    fieldName: "email",
    emailLabel: "",
    buttonLabel: "Subscribe",
    note: "You can unsubscribe at any time.",
    animation: { ...DEFAULT_ANIMATION, type: "slide-up", duration: 600 },
  },
  render: Newsletter,
};
