import type { ComponentConfig } from "@puckeditor/core";
import { Columns, type ColumnsProps } from "@/blocks/Columns/Columns";
import { AnchorField } from "./fields/AnchorField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";

/** The blocks that can go inside a column. */
export const COLUMN_CONTENT = ["Heading", "Paragraph", "Picture", "Button"];

const slot = { type: "slot" as const, allow: COLUMN_CONTENT };

/** Field definitions only. DOES NOT GO INTO THE ZIP. */
export const columnsConfig: ComponentConfig<ColumnsProps> = {
  label: "Sütunlar",
  fields: {
    count: {
      type: "radio",
      label: "Sütun sayısı",
      options: [
        { label: "2", value: 2 },
        { label: "3", value: 3 },
        { label: "4", value: 4 },
      ],
    },
    align: {
      type: "select",
      label: "Dikey hiza",
      options: [
        { label: "Üstte", value: "start" },
        { label: "Ortada", value: "center" },
        { label: "Altta", value: "end" },
      ],
    },
    // The content is edited on the canvas: blocks are dragged into each column.
    col1: slot,
    col2: slot,
    col3: slot,
    col4: slot,
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveNumberField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  } as ComponentConfig<ColumnsProps>["fields"],
  defaultProps: {
    count: 2,
    align: "start",
    // Starts with a heading and a line of text in each column, so the
    // block shows what it is for; the editor gives the inner blocks ids.
    col1: [
      { type: "Heading", props: { text: "First column", level: "h3" } },
      { type: "Paragraph", props: { text: "Drag text, images and buttons into a column.", tone: "muted" } },
    ],
    col2: [
      { type: "Heading", props: { text: "Second column", level: "h3" } },
      { type: "Paragraph", props: { text: "Each column stacks its blocks from top to bottom.", tone: "muted" } },
    ],
    col3: [],
    col4: [],
    animation: { ...DEFAULT_ANIMATION, type: "slide-up", duration: 600 },
  },
  render: Columns,
};
