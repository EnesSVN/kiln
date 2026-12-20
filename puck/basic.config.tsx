import type { ComponentConfig } from "@puckeditor/core";
import { Button, type ButtonProps } from "@/blocks/Basic/Button";
import { Heading, type HeadingProps } from "@/blocks/Basic/Heading";
import { Paragraph, type ParagraphProps } from "@/blocks/Basic/Paragraph";
import { Picture, type PictureProps } from "@/blocks/Basic/Picture";
import { ImageField } from "./fields/ImageField";
import { imageRatioField } from "./image-options.config";

/**
 * Field definitions only. DOES NOT GO INTO THE ZIP.
 *
 * Small blocks for inside a column. They have no section of their own (no
 * padding, no animation, no anchor): the column around them provides that.
 */

export const headingConfig: ComponentConfig<HeadingProps> = {
  label: "Başlık metni",
  fields: {
    text: { type: "text", label: "Başlık" },
    level: {
      type: "radio",
      label: "Boyut",
      options: [
        { label: "Büyük", value: "h2" },
        { label: "Küçük", value: "h3" },
      ],
    },
  },
  defaultProps: { text: "A heading", level: "h2" },
  render: (props) => <Heading {...props} />,
};

export const paragraphConfig: ComponentConfig<ParagraphProps> = {
  label: "Metin",
  fields: {
    text: { type: "textarea", label: "Metin" },
    tone: {
      type: "radio",
      label: "Renk",
      options: [
        { label: "Normal", value: "normal" },
        { label: "Soluk", value: "muted" },
      ],
    },
  },
  defaultProps: { text: "A few sentences about this part of the page.", tone: "normal" },
  render: (props) => <Paragraph {...props} />,
};

export const pictureConfig: ComponentConfig<PictureProps> = {
  label: "Görsel",
  fields: {
    image: { type: "custom", label: "Görsel", render: ImageField },
    imageRatio: imageRatioField("4/3"),
    caption: { type: "text", label: "Alt yazı" },
  },
  defaultProps: { image: { src: "", alt: "" }, caption: "" },
  render: Picture,
};

export const buttonConfig: ComponentConfig<ButtonProps> = {
  label: "Buton",
  fields: {
    label: { type: "text", label: "Buton metni (boşsa çıkmaz)" },
    href: { type: "text", label: "Bağlantı" },
    variant: {
      type: "radio",
      label: "Görünüş",
      options: [
        { label: "Dolu", value: "primary" },
        { label: "Çerçeveli", value: "secondary" },
      ],
    },
  },
  defaultProps: { label: "Get in touch", href: "#contact", variant: "primary" },
  render: (props) => <Button {...props} />,
};
