import type { ComponentConfig } from "@puckeditor/core";
import { WhatsApp, type WhatsAppProps } from "@/blocks/WhatsApp/WhatsApp";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";

/** Field definitions only. The component is under blocks/ and knows nothing about Puck. DOES NOT GO INTO THE ZIP. */
export const whatsappConfig: ComponentConfig<WhatsAppProps> = {
  label: "WhatsApp düğmesi",
  fields: {
    number: { type: "text", label: "Numara (ülke koduyla: +90 532 …)" },
    prefill: { type: "textarea", label: "Hazır mesaj (ziyaretçi değiştirebilir)" },
    label: { type: "text", label: "Düğme yazısı (boşsa yalnız simge)" },
    position: {
      type: "radio",
      label: "Köşe",
      options: [
        { label: "Sağ alt", value: "right" },
        { label: "Sol alt", value: "left" },
      ],
    },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    // 555-01xx is reserved for fictional numbers: the example must not reach a real person.
    number: "+1 202 555 0100",
    prefill: "Hello! I have a question.",
    label: "Message us",
    position: "right",
    animation: { ...DEFAULT_ANIMATION, type: "scale", trigger: "load", delay: 600 },
  },
  render: WhatsApp,
};
