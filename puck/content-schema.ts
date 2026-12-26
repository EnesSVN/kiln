import { z } from "zod";
import { SiteSchema } from "@/lib/schema";
import { SLOT_PROPS } from "@/lib/slots.mjs";
import { CollectionField } from "./collection.config";
import { createPuckConfig } from "./config";
import { AnchorField } from "./fields/AnchorField";
import { AnimationField } from "./fields/AnimationField";
import { AppearanceField } from "./fields/AppearanceField";
import { ImageField, ImageListField, NamedImageField } from "./fields/ImageField";
import { LinkField } from "./fields/LinkField";
import { ResponsiveBandField, ResponsiveNumberField } from "./fields/ResponsiveNumberField";

/**
 * The content model as JSON Schema: what a valid content/site.json looks
 * like, block by block.
 *
 * The downloaded project has no zod and no editor, yet someone (a person,
 * a script, an agent) may edit content/site.json by hand. The export ships
 * this model as content/site.schema.json together with a small checker
 * (`npm run check`), so a broken edit is caught with a plain message
 * before the build fails with a stack trace.
 *
 * Two sources, so the model cannot drift from the studio:
 * - the site itself (meta, theme, pages) comes from the zod schema in
 *   lib/schema.ts;
 * - each block's props come from its field definitions in puck/: the same
 *   fields the right panel shows.
 *
 * The result is written to lib/content-schema.json by the editor test
 * suite (KILN_SNAPSHOT=1 npm run test:editor); scripts/bundle.mjs carries
 * it to the export. BELONGS TO THE STUDIO.
 */

export type JsonSchema = Record<string, unknown>;

export type ContentSchema = {
  /** The site file without block props: meta, theme, pages, the node shape. */
  site: JsonSchema;
  /** Shared value shapes the block props point to with $ref. */
  defs: Record<string, JsonSchema>;
  /** One props schema per built-in block type. */
  blocks: Record<string, JsonSchema>;
};

const SPACE = [0, 4, 8, 12, 16, 24, 32, 48, 64, 96];

const DEFS: Record<string, JsonSchema> = {
  image: {
    type: "object",
    properties: {
      src: { type: "string" },
      alt: { type: "string" },
      sources: {
        type: "array",
        items: {
          type: "object",
          properties: { w: { type: "number" }, src: { type: "string" } },
          required: ["w", "src"],
        },
      },
      focus: {
        type: "object",
        properties: {
          x: { type: "number", minimum: 0, maximum: 100 },
          y: { type: "number", minimum: 0, maximum: 100 },
        },
      },
    },
    required: ["src"],
  },
  animation: {
    type: "object",
    properties: {
      type: { enum: ["none", "fade", "slide-up", "slide-left", "scale", "blur"] },
      duration: { type: "number", minimum: 0 },
      delay: { type: "number", minimum: 0 },
      trigger: { enum: ["load", "scroll"] },
      once: { type: "boolean" },
      splitBy: { enum: ["none", "word", "char"] },
      stagger: { type: "number", minimum: 0 },
    },
  },
  appearance: {
    type: "object",
    properties: {
      background: { type: "string" },
      align: { enum: ["left", "center", "right"] },
      radius: { type: "number", minimum: 0, maximum: 64 },
      textScale: { type: "number", minimum: 50, maximum: 200 },
      width: { type: "number", minimum: 0 },
    },
  },
  spacing: {
    anyOf: [
      { type: "number" },
      {
        type: "object",
        properties: { base: { type: "number" }, md: { type: "number" }, lg: { type: "number" } },
        required: ["base"],
      },
    ],
    description: `Pixels; the nearest step of ${SPACE.join(", ")} is used.`,
  },
  anchor: { type: "string", pattern: "^[a-z0-9-]*$" },
};

type Field = Record<string, unknown>;

function customField(field: Field): JsonSchema {
  const render = field.render;
  if (render === AnchorField) return { $ref: "#/$defs/anchor" };
  if (render === AnimationField) return { $ref: "#/$defs/animation" };
  if (render === AppearanceField) return { $ref: "#/$defs/appearance" };
  if (render === ImageField || render === NamedImageField) return { $ref: "#/$defs/image" };
  if (render === ImageListField) return { type: "array", items: { $ref: "#/$defs/image" } };
  if (render === LinkField) return { type: "string" };
  if (render === CollectionField) return { type: "string" };
  if (render === ResponsiveNumberField || render === ResponsiveBandField) return { $ref: "#/$defs/spacing" };
  // A custom field this model does not know: any value is accepted.
  return {};
}

function fieldsSchema(fields: Record<string, Field>): JsonSchema {
  return {
    type: "object",
    properties: Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, fieldSchema(field)])),
  };
}

function fieldSchema(field: Field): JsonSchema {
  switch (field.type) {
    case "text":
    case "textarea":
      return { type: "string" };
    case "number":
      return {
        type: "number",
        ...(typeof field.min === "number" ? { minimum: field.min } : {}),
        ...(typeof field.max === "number" ? { maximum: field.max } : {}),
      };
    case "select":
    case "radio":
      return { enum: (field.options as { value: unknown }[]).map((o) => o.value) };
    case "array":
      return { type: "array", items: fieldsSchema((field.arrayFields ?? {}) as Record<string, Field>) };
    case "object":
      return fieldsSchema((field.objectFields ?? {}) as Record<string, Field>);
    case "slot":
      return {
        type: "array",
        items: { $ref: "#/$defs/node" },
        ...(Array.isArray(field.allow) ? { allowedBlocks: field.allow } : {}),
      };
    case "custom":
      return customField(field);
    default:
      return {};
  }
}

/** Drops zod's generated defaults: a random id default would change the file on every run. */
function withoutDefaults(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutDefaults);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([k]) => k !== "default" && k !== "$schema")
        .map(([k, v]) => [k, withoutDefaults(v)]),
    );
  }
  return value;
}

export function buildContentSchema(): ContentSchema {
  const site = withoutDefaults(
    z.toJSONSchema(SiteSchema, { io: "input", unrepresentable: "any" }),
  ) as JsonSchema;
  const config = createPuckConfig("en", "en");
  const blocks = Object.fromEntries(
    Object.entries(config.components)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([type, cfg]) => {
        const schema = fieldsSchema((cfg.fields ?? {}) as unknown as Record<string, Field>);
        for (const key of (SLOT_PROPS as Record<string, string[]>)[type] ?? []) {
          (schema.properties as Record<string, JsonSchema>)[key] ??= { type: "array", items: { $ref: "#/$defs/node" } };
        }
        return [type, schema];
      }),
  );
  return { site, defs: DEFS, blocks };
}
