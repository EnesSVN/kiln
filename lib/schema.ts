/**
 * The schema = the single source of truth.
 *
 * This file is STUDIO-side and does NOT go into the output repo (so it
 * does not carry the zod dependency). The types that go to the blocks are
 * in lib/types.ts.
 */
import { z } from "zod";
import { BLOCK_DESCRIPTIONS } from "./block-info.mjs";
import { type Lang, type UIKey, ui } from "./i18n";
import { CUSTOM_NAME_PATTERN, CUSTOM_LIMIT, customBlockName } from "./custom-block-core.mjs";
import {
  COLLECTION_LIMIT,
  COLLECTION_NAME_PATTERN,
  ENTRY_SLUG_PATTERN,
  ENTRY_SLUG_RESERVED,
  FIELD_KEY_PATTERN,
  FIELD_TYPES,
  POSTS_KIND,
  entryPagesIssue,
  entrySlug,
} from "./collections-core.mjs";
import { moveReservedSlugs } from "./pages";
import { HOME_PAGE, LANG_CODE, secondLang, migrateToPages, slugIssue } from "./pages-core.mjs";
import { PRESETS } from "./presets";
import { COLOR_PATTERN } from "./tokens-core.mjs";
import type { Animation, CollectionFieldType, Density, Site, Tokens } from "./types";
import { newId } from "./id";

/*
  Validation messages are in the editor's language. Zod's own messages were
  English and ours were Turkish: an English interface showed Turkish
  messages and a Turkish interface showed English ones. The language is set
  from the editor's language store.
  */
let schemaLang: Lang = "en";

/** Sets the language of validation messages (Zod's included). */
export function setSchemaLang(lang: Lang): void {
  if (lang === schemaLang) return;
  schemaLang = lang;
  z.config(lang === "tr" ? z.locales.tr() : z.locales.en());
}

const message = (key: UIKey, values?: Record<string, string | number>) => ui(schemaLang, key, values);

/** "pages.0.slug"; an empty path is the root itself. */
export function pathLine(path: readonly PropertyKey[]): string {
  return path.map(String).join(".") || message("schemaRoot");
}

/** "pages.0.slug: …" — the one-line problem shown to the user. */
export function issueLine(issue: { path: readonly PropertyKey[]; message: string }): string {
  return `${pathLine(issue.path)}: ${issue.message}`;
}

/** The lengths search engines cut at: title 60, description 160. */
export const TITLE_LIMIT = 60;
export const DESCRIPTION_LIMIT = 160;

/** Trims text to at most `limit` characters; does not split an emoji or a combined letter in the middle. */
export function truncateText(text: string, limit: number): string {
  if (text.length <= limit) return text;
  let result = "";
  for (const letter of text) {
    if (result.length + letter.length > limit) break;
    result += letter;
  }
  return result;
}

/**
 * Length-limited text: a value over the limit is TRIMMED, not rejected.
 *
 * `.max(60)` rejected it, and one field's rejection took down the whole
 * site: a 61-character name (e.g. from the "rename" dialog, which has no
 * limit) made the saved site unreadable on the next open. Losing the site
 * over text a search engine would cut anyway is out of proportion.
 */
const limitedText = (limit: number) => z.string().transform((m) => truncateText(m, limit));

/** The steps in lib/scale.mjs — tests/export-files.test.mjs checks they match. */
export const SPACE_STEPS = [0, 4, 8, 12, 16, 24, 32, 48, 64, 96] as const;

/** T | { base, md?, lg? } */
export const responsive = <T extends z.ZodTypeAny>(inner: T) =>
  z.union([
    inner,
    z.object({
      base: inner,
      md: inner.optional(),
      lg: inner.optional(),
    }),
  ]);

export const AnimationSchema = z.object({
  type: z.enum(["none", "fade", "slide-up", "slide-left", "scale", "blur"]),
  duration: z.number().min(0).max(2000).default(500),
  delay: z.number().min(0).max(2000).default(0),
  trigger: z.enum(["load", "scroll"]).default("scroll"),
  once: z.boolean().default(true),
  splitBy: z.enum(["none", "word", "char"]).default("none"),
  stagger: z.number().min(0).max(200).default(40),
});

export const DensitySchema = z.enum(["compact", "normal", "wide"]);

/**
 * Theme colour: only #rgb or #rrggbb.
 *
 * An invalid value is NOT REJECTED, it is repaired to the first preset's
 * colour. Rejecting would make an old broken record (e.g. bg: "#fffff")
 * never open; the repair opens the site and fixes only that colour. Since
 * colours go into CSS, SVG and generated code, the pattern is on all six
 * keys.
 */
const DEFAULT_COLORS = PRESETS[0].tokens.colors;
const color = (key: keyof typeof DEFAULT_COLORS) =>
  z.string().regex(COLOR_PATTERN).catch(DEFAULT_COLORS[key]);

export const TokensSchema = z.object({
  colors: z.object({
    bg: color("bg"),
    fg: color("fg"),
    muted: color("muted"),
    primary: color("primary"),
    primaryFg: color("primaryFg"),
    border: color("border"),
  }),
  font: z.object({ heading: z.string(), body: z.string() }),
  scale: z.object({
    h1: z.number(),
    h2: z.number(),
    h3: z.number(),
    body: z.number(),
  }),
  radius: z.number().min(0).max(24),
  // Old JSON files kept spacing as a number; it is turned into the nearest density.
  spacing: z.union([
    DensitySchema,
    z.number().transform((n): Density => (n <= 12 ? "compact" : n >= 24 ? "wide" : "normal")),
  ]),
});

/** Post date: 2026-03-14. Month and day in the valid range. */
const DATE_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/**
 * Is it a day that exists on the calendar? The pattern let "2026-02-31"
 * through: the sitemap and the date format showed it as "3 March", while
 * the JSON-LD and <time> carried the invalid date.
 */
export function isValidDate(dateText: string): boolean {
  if (!DATE_PATTERN.test(dateText)) return false;
  const [y, a, g] = dateText.split("-").map(Number);
  const d = new Date(Date.UTC(y, a - 1, g));
  return d.getUTCFullYear() === y && d.getUTCMonth() === a - 1 && d.getUTCDate() === g;
}

export const NodeSchema = z.object({
  id: z.string(),
  type: z.string(),
  props: z.record(z.string(), z.unknown()),
});

export const PageSchema = z.object({
  slug: z.string(),
  title: limitedText(TITLE_LIMIT),
  description: limitedText(DESCRIPTION_LIMIT).optional(),
  seoTitle: limitedText(TITLE_LIMIT).optional(),
  ogImage: z.string().optional(),
  noindex: z.boolean().optional(),
  post: z
    .object({ date: z.string().refine(isValidDate, { error: () => message("schemaDate") }) })
    .optional(),
  translationOf: z.string().optional(),
  nodes: z.array(NodeSchema),
});

/**
 * The page list: a full home page. That the addresses are valid and
 * unique is checked at site level (checkPageUrls): an address
 * like "en/about" is valid only if the site's second language is "en".
 * The rules are in lib/pages-core.mjs — the editor warns with the same
 * function.
 */
const PagesSchema = z
  .array(PageSchema)
  .min(1)
  .superRefine((pages, ctx) => {
    const homeCount = pages.filter((p) => p.slug === HOME_PAGE).length;
    if (homeCount !== 1) {
      ctx.addIssue({ code: "custom", message: message("schemaHomeCount", { count: homeCount }) });
    }
  });

function checkPageUrls(
  site: {
    meta: { lang: string; altLang?: string };
    pages: { slug: string }[];
    collections?: { name: string; pages?: boolean }[];
  },
  ctx: z.RefinementCtx,
) {
  const code = secondLang(site.meta);
  // The second language's home page is the basis for all that language's
  // pages: their menu, where the language switch goes. The editor does not
  // delete it; this is for hand-written records.
  if (code && !site.pages.some((p) => p.slug === code)) {
    ctx.addIssue({ code: "custom", path: ["meta", "altLang"], message: message("schemaAltHome", { code: code }) });
  }
  // A collection's entry pages live at /<name>/: the name must be free.
  (site.collections ?? []).forEach((c, i) => {
    const issue = c.pages ? entryPagesIssue(c.name, code) : null;
    if (issue) {
      ctx.addIssue({
        code: "custom",
        path: ["collections", i, "pages"],
        message: message(issue === "reserved" ? "schemaEntryPagesReserved" : "schemaEntryPagesAltLang", { name: c.name }),
      });
    }
  });
  site.pages.forEach((p, i) => {
    if (p.slug === HOME_PAGE) return;
    const prev = site.pages.slice(0, i).map((x) => x.slug);
    const issue = slugIssue(p.slug, prev, code);
    if (issue) {
      ctx.addIssue({ code: "custom", path: ["pages", i, "slug"], message: `${message(issue as UIKey)} "${p.slug}"` });
    }
  });
}

/**
 * Custom blocks. Whether the source follows the rules (imports,
 * "use client") is checked not here but in the editor and the export
 * (lib/custom-block-core.mjs): the schema looks only at the record's shape,
 * so an old record breaking a rule still opens and can be fixed.
 */
const CustomBlocksSchema = z
  .array(
    z.object({
      name: z.string().regex(CUSTOM_NAME_PATTERN, { error: () => message("schemaCustomName") }),
      source: z.string().max(CUSTOM_LIMIT.size),
    }),
  )
  .max(CUSTOM_LIMIT.count)
  .superRefine((list, ctx) => {
    const seen = new Set<string>();
    list.forEach((b, i) => {
      if (b.name in BLOCK_DESCRIPTIONS) {
        ctx.addIssue({ code: "custom", path: [i, "name"], message: message("schemaCustomBuiltin", { name: b.name }) });
      }
      if (seen.has(b.name)) {
        ctx.addIssue({ code: "custom", path: [i, "name"], message: message("schemaCustomTwice", { name: b.name }) });
      }
      seen.add(b.name);
      const inSource = customBlockName(b.source);
      if (inSource !== b.name) {
        ctx.addIssue({
          code: "custom",
          path: [i, "source"],
          message: message("schemaCustomMismatch", { source: inSource ?? message("schemaNone"), name: b.name }),
        });
      }
    });
  });

/**
 * Collections: the field list and the entries. An entry's values are not
 * checked against the fields here: a value of the wrong type is shown as
 * empty and fixed in the editor, not a reason to refuse the whole site.
 * The downloaded project's `npm run check` reports it.
 */
const CollectionSchema = z
  .object({
    name: z.string().regex(COLLECTION_NAME_PATTERN, { error: () => message("schemaCollectionName") }),
    label: z.string(),
    fields: z
      .array(
        z.object({
          key: z.string().regex(FIELD_KEY_PATTERN, { error: () => message("schemaFieldKey") }),
          label: z.string(),
          type: z.enum(FIELD_TYPES as [CollectionFieldType, ...CollectionFieldType[]]),
          options: z.array(z.string()).optional(),
        }),
      )
      .max(COLLECTION_LIMIT.fields),
    entries: z
      .array(
        z.object({
          slug: z.string().regex(ENTRY_SLUG_PATTERN, { error: () => message("schemaEntrySlug") }),
          data: z.record(z.string(), z.unknown()),
        }),
      )
      .max(COLLECTION_LIMIT.entries)
      .optional(),
    pages: z.boolean().optional(),
  })
  .superRefine((c, ctx) => {
    const keys = new Set<string>();
    c.fields.forEach((f, i) => {
      if (keys.has(f.key)) ctx.addIssue({ code: "custom", path: ["fields", i, "key"], message: message("schemaFieldTwice", { key: f.key }) });
      keys.add(f.key);
    });
    const slugs = new Set<string>();
    (c.entries ?? []).forEach((e, i) => {
      if (slugs.has(e.slug)) ctx.addIssue({ code: "custom", path: ["entries", i, "slug"], message: message("schemaEntryTwice", { slug: e.slug }) });
      slugs.add(e.slug);
    });
  });

const CollectionsSchema = z
  .array(CollectionSchema)
  .max(COLLECTION_LIMIT.collections)
  .superRefine((list, ctx) => {
    const seen = new Set<string>();
    list.forEach((c, i) => {
      if (seen.has(c.name)) ctx.addIssue({ code: "custom", path: [i, "name"], message: message("schemaCollectionTwice", { name: c.name }) });
      seen.add(c.name);
    });
  });

const SiteObjectSchema = z.object({
  // An id is generated when old/hand-written JSON without one is read.
  id: z.string().min(1).default(newId),
  version: z.literal(4),
  meta: z.object({
    title: limitedText(TITLE_LIMIT),
    description: limitedText(DESCRIPTION_LIMIT),
    // The publish address. Its format is fixed during export (export-core ·
    // siteUrl); if invalid, it falls back to a placeholder; the site is not
    // rejected.
    url: z.string().optional(),
    ogImage: z.string().optional(),
    lang: z.string().default("tr"),
    altLang: z
      .string()
      .regex(LANG_CODE, { error: () => message("schemaAltLang") })
      .optional(),
    business: z
      .object({
        // For JSON-LD LocalBusiness
        name: z.string(),
        phone: z.string().optional(),
        address: z.string().optional(),
        geo: z.tuple([z.number(), z.number()]).optional(),
      })
      .optional(),
  }),
  tokens: TokensSchema,
  pages: PagesSchema,
  locked: z.array(z.string()).optional(),
  custom: CustomBlocksSchema.optional(),
  collections: CollectionsSchema.optional(),
}).superRefine(checkPageUrls);

/**
 * Version 1 records (one page, blocks in `nodes`) are turned into a
 * one-page site when read: old localStorage records, "Download JSON" files
 * and the content/page.json of old zips keep opening.
 */
/**
 * Block prop keys that older versions saved under Turkish names. Sites saved
 * before the rename keep their contact form labels.
 */
const LEGACY_PROP_KEYS: Record<string, Record<string, string>> = {
  Contact: { gonderEtiketi: "submitLabel", formEtiketleri: "formLabels" },
};
const LEGACY_FORM_LABEL_KEYS: Record<string, string> = { isim: "name", telefon: "phone", mesaj: "message" };

function renameKeys(obj: Record<string, unknown>, keys: Record<string, string>): Record<string, unknown> {
  let out = obj;
  for (const [from, to] of Object.entries(keys)) {
    if (from in out) {
      const { [from]: value, ...rest } = out;
      out = to in rest ? rest : { ...rest, [to]: value };
    }
  }
  return out;
}

/** Renames legacy prop keys on every block of every page. Returns the input untouched when nothing changes. */
export function upgradeLegacyProps(raw: unknown): unknown {
  const site = raw as { pages?: { nodes?: { type?: unknown; props?: unknown }[] }[] } | null;
  if (!site || typeof site !== "object" || !Array.isArray(site.pages)) return raw;
  let changed = false;
  const pages = site.pages.map((page) => {
    if (!page || typeof page !== "object" || !Array.isArray(page.nodes)) return page;
    const nodes = page.nodes.map((node) => {
      const keys = node && typeof node.type === "string" ? LEGACY_PROP_KEYS[node.type] : undefined;
      if (!keys || !node.props || typeof node.props !== "object") return node;
      let props = renameKeys(node.props as Record<string, unknown>, keys);
      const labels = props.formLabels;
      if (labels && typeof labels === "object" && !Array.isArray(labels)) {
        const upgraded = renameKeys(labels as Record<string, unknown>, LEGACY_FORM_LABEL_KEYS);
        if (upgraded !== labels) props = { ...props, formLabels: upgraded };
      }
      if (props === node.props) return node;
      changed = true;
      return { ...node, props };
    });
    return nodes.some((n, i) => n !== page.nodes![i]) ? { ...page, nodes } : page;
  });
  return changed ? { ...site, pages } : raw;
}

/**
 * A header's generated id was "kiln-header-<id>"; it is "site-header-<id>"
 * now, so the downloaded project does not carry the studio's name. A link
 * of this site saved to the old id ("#kiln-header-n1", "/about#kiln-header-n1")
 * is pointed at the new one: a whole value that is such a link, or such a
 * link written in a text as [label](address). A link to another site, a
 * text that only mentions the id and the code of a custom block are left
 * as they are.
 */
export function renameHeaderAnchors(raw: unknown): unknown {
  const LINK = /^(\/[^\s#?]*(?:\?[^\s#]*)?)?#kiln-header-([\w-]+)$/;
  const IN_TEXT = /\]\((\/[^\s#?)]*(?:\?[^\s#)]*)?)?#kiln-header-([\w-]+)\)/g;
  const walk = (value: unknown): unknown => {
    if (typeof value === "string") {
      const m = LINK.exec(value);
      if (m) return `${m[1] ?? ""}#site-header-${m[2]}`;
      return value.includes("](") ? value.replace(IN_TEXT, (_, path = "", id) => `](${path}#site-header-${id})`) : value;
    }
    if (Array.isArray(value)) {
      const out = value.map(walk);
      return out.some((v, i) => v !== value[i]) ? out : value;
    }
    if (value && typeof value === "object") {
      let changed = false;
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value)) {
        out[k] = walk(v);
        if (out[k] !== v) changed = true;
      }
      return changed ? out : value;
    }
    return value;
  };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
  // A custom block's code is the user's own: it is not rewritten.
  const { custom, ...rest } = raw as Record<string, unknown>;
  const walked = walk(rest);
  if (walked === rest) return raw;
  return custom === undefined ? walked : { ...(walked as object), custom };
}

/**
 * An entry saved under a name that is now a route of its folder ("index",
 * "opengraph-image") is given a free name, so the site still opens with
 * the entry in it instead of failing the check.
 */
export function renameReservedEntries(raw: unknown): unknown {
  if (!raw || typeof raw !== "object" || !Array.isArray((raw as { collections?: unknown }).collections)) return raw;
  const site = raw as { collections: unknown[] };
  let changed = false;
  const collections = site.collections.map((c) => {
    const entries = (c as { entries?: unknown })?.entries;
    if (!Array.isArray(entries) || !entries.some((e) => ENTRY_SLUG_RESERVED.includes(e?.slug))) return c;
    changed = true;
    const taken = entries.map((e) => e?.slug).filter((s): s is string => typeof s === "string");
    return {
      ...(c as object),
      entries: entries.map((e) => {
        if (!ENTRY_SLUG_RESERVED.includes(e?.slug)) return e;
        const slug = entrySlug(e.slug, taken);
        taken.push(slug);
        return { ...e, slug };
      }),
    };
  });
  return changed ? { ...site, collections } : raw;
}

/**
 * The posts' collection of a downloaded project's site.json says only
 * where its posts' files are; in the studio a post is a page, so the
 * entry is dropped. A content/site.json read without its zip has no posts
 * in it: the import says so (lib/import-site.ts).
 */
export function dropPostsCollection(raw: unknown): unknown {
  const list = (raw as { collections?: unknown } | null)?.collections;
  if (!Array.isArray(list) || !list.some((c) => c?.kind === POSTS_KIND)) return raw;
  const collections = list.filter((c) => c?.kind !== POSTS_KIND);
  const { collections: _all, ...rest } = raw as Record<string, unknown>;
  return collections.length ? { ...rest, collections } : rest;
}

export const SiteSchema = z.preprocess(
  (raw) =>
    renameReservedEntries(renameHeaderAnchors(upgradeLegacyProps(moveReservedSlugs(dropPostsCollection(migrateToPages(raw)))))),
  SiteObjectSchema,
);

/**
 * If the schema and lib/types.ts drift apart, this does not compile.
 * In phase 3 the blocks will trust types.ts and the schema will do the
 * validating — we need to be sure both say the same thing.
 */
type Assert<_A extends _B, _B> = true;
export type _AnimationMatches = Assert<z.infer<typeof AnimationSchema>, Animation>;
export type _TokensMatches = Assert<z.infer<typeof TokensSchema>, Tokens>;
export type _SiteMatches = Assert<z.infer<typeof SiteSchema>, Site>;

/** Raw JSON → a validated Site. Throws if invalid. */
export function parseSite(input: unknown): Site {
  return SiteSchema.parse(input);
}
