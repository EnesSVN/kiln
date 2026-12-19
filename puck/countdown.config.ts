import type { ComponentConfig } from "@puckeditor/core";
import { Countdown, type CountdownProps } from "@/blocks/Countdown/Countdown";
import { AnchorField } from "./fields/AnchorField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";

/** UTC offsets: the most used ones. Turkey is +03:00. */
const OFFSETS = [
  "-10:00", "-09:00", "-08:00", "-07:00", "-06:00", "-05:00", "-04:00", "-03:00", "-01:00",
  "+00:00", "+01:00", "+02:00", "+03:00", "+04:00", "+05:00", "+05:30", "+06:00", "+07:00",
  "+08:00", "+09:00", "+10:00", "+12:00",
];

/** Field definitions only. The component is under blocks/ and knows nothing about Puck. DOES NOT GO INTO THE ZIP. */
export const countdownConfig: ComponentConfig<CountdownProps> = {
  label: "Geri sayım",
  fields: {
    title: { type: "text", label: "Başlık" },
    subtitle: { type: "textarea", label: "Alt başlık" },
    date: { type: "text", label: "Tarih (YYYY-AA-GG)" },
    time: { type: "text", label: "Saat (SS:DD, boşsa gün başı)" },
    offset: {
      type: "select",
      label: "Saat dilimi (UTC farkı)",
      options: OFFSETS.map((f) => ({ label: `UTC${f}`, value: f })),
    },
    endedText: { type: "text", label: "Süre dolunca görünen metin" },
    cta: {
      type: "object",
      label: "Buton",
      objectFields: {
        label: { type: "text", label: "Buton metni (boşsa çıkmaz)" },
        href: { type: "text", label: "Bağlantı" },
      },
    },
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveNumberField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  /*
    The default date is 30 days after the day the new block is added: with
    a fixed date written in, one day it would be in the past and the block
    would look "finished" when first added. A defaultProps getter, not
    resolveData: Puck reads it while adding the block.
  */
  get defaultProps(): CountdownProps {
    return {
      anchorId: "",
      title: "Doors open in",
      subtitle: "",
      date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
      time: "19:00",
      offset: "+00:00",
      endedText: "We're open. See you there!",
      cta: { label: "", href: "" },
      animation: { ...DEFAULT_ANIMATION, type: "slide-up", duration: 600 },
    };
  },
  render: Countdown,
};
