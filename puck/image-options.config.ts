import type { Field } from "@puckeditor/core";
import type { ImageRatio } from "@/lib/image-ratio";

/**
 * Field definitions only. DOES NOT GO INTO THE ZIP.
 *
 * These fields have no default prop: Puck writes a block's default props
 * into blocks that lack them when a site opens, which would change every
 * saved site (and add a version) just by opening it. The block falls back
 * to its own default instead, and the block's default is listed first so
 * an empty select shows the value the block really uses.
 */

const SIDES = [
  { label: "Solda", value: "left" },
  { label: "Sağda", value: "right" },
] as const;

/** Which side of the block the image is on. */
export function imagePositionField(fallback: "left" | "right"): Field<"left" | "right" | undefined> {
  return {
    type: "select",
    label: "Görselin yeri",
    options: [...SIDES.filter((o) => o.value === fallback), ...SIDES.filter((o) => o.value !== fallback)],
  };
}

const RATIOS: { label: string; value: ImageRatio }[] = [
  { label: "Geniş (16:9)", value: "16/9" },
  { label: "Fotoğraf (3:2)", value: "3/2" },
  { label: "Klasik (4:3)", value: "4/3" },
  { label: "Kare (1:1)", value: "1/1" },
  { label: "Dikey (4:5)", value: "4/5" },
  { label: "Uzun dikey (3:4)", value: "3/4" },
];

/** The image's shape; the block crops it to this ratio around its focal point. */
export function imageRatioField(fallback: ImageRatio): Field<ImageRatio | undefined> {
  return {
    type: "select",
    label: "Görsel oranı",
    options: [...RATIOS.filter((o) => o.value === fallback), ...RATIOS.filter((o) => o.value !== fallback)],
  };
}
