/**
 * Plain TypeScript types. NO runtime imports here.
 *
 * The blocks and the content in content/site.json are typed against
 * these; nothing here exists at runtime.
 */

/** A single value or one per breakpoint: 16 | { base: 16, md: 32 } */
export type Responsive<T> = T | { base: T; md?: T; lg?: T };

/** Fixed spacing scale. No arbitrary values — see lib/responsive.ts */
export type Space = 0 | 4 | 8 | 12 | 16 | 24 | 32 | 48 | 64 | 96;

export type AnimationType =
  | "none"
  | "fade"
  | "slide-up"
  | "slide-left"
  | "scale"
  | "blur";

export type Animation = {
  type: AnimationType;
  duration: number;
  delay: number;
  trigger: "load" | "scroll";
  once: boolean;
  splitBy: "none" | "word" | "char";
  stagger: number;
};

/**
 * The node id is passed as a prop during render (lib/render.tsx).
 * It is NOT part of the block's prop type, because the editor manages
 * `id` itself — it is only added to the component signature.
 */
export type WithNodeId<T> = T & { id?: string };

/** alt is required — an image without alt text is not allowed. */
export type Image = {
  src: string;
  alt: string;
  /**
   * Smaller versions of the same image (400/800/1600). Present for uploaded
   * photos, absent for images linked by URL or SVGs. Media builds a srcset
   * from them; when absent it uses the single source.
   */
  sources?: { w: number; src: string }[];
  /**
   * Focal point, in percent (0–100; 50/50 is the centre). When a block trims
   * the image to its own shape (object-cover), this point stays in view. If
   * missing, the centre.
   */
  focus?: { x: number; y: number };
};

/**
 * A block's "Appearance" settings (lib/appearance.ts). All optional; anything
 * not set comes from the theme. Older records have no such field and the
 * block looks as it always did.
 */
export type Appearance = {
  /** "surface" | "accent" | "inverted", or your own colour (#rrggbb). */
  background?: string;
  align?: "left" | "center" | "right";
  /** Corner radius in pixels (0–64). */
  radius?: number;
  /** Text size as a percentage of the theme's (50–200). */
  textScale?: number;
  /** Content width in pixels; 0 = edge to edge. */
  width?: number;
};

export type Link = { label: string; href: string };

/**
 * One row of the language switch. The renderer builds it from the pages and
 * passes it only to the language switch block; it is not stored in
 * site.json. If the page has no translation in the other language, the
 * address is that language's home page.
 */
export type LanguageLink = { lang: string; href: string; current: boolean };

/** Spacing density — drives the blocks' inner spacing (--space). */
export type Density = "compact" | "normal" | "wide";

export type Tokens = {
  colors: {
    bg: string;
    fg: string;
    muted: string;
    primary: string;
    primaryFg: string;
    border: string;
  };
  font: { heading: string; body: string };
  scale: { h1: number; h2: number; h3: number; body: number };
  radius: number;
  spacing: Density;
};

export type Business = {
  name: string;
  phone?: string;
  address?: string;
  geo?: [number, number];
};

export type Meta = {
  title: string;
  description: string;
  /** Public address ("https://example.org"). Sitemap, canonical address and share card. */
  url?: string;
  ogImage?: string;
  lang: string;
  /**
   * Second language ("en"). If set, the site is bilingual: that language's
   * page addresses start with the language code ("/en", "/en/about"), and
   * pages are linked to each other with hreflang. If empty, the site has one
   * language.
   */
  altLang?: string;
  business?: Business;
};

/** Named SiteNode so it is not confused with the DOM's Node. */
export type SiteNode = {
  id: string;
  type: string;
  props: Record<string, unknown>;
};

/**
 * One page of the site. slug "" is the home page ("/"), the others are
 * "/slug". title is the name shown in the menu and the browser tab; the
 * home page takes its tab title and description from meta.
 */
export type Page = {
  slug: string;
  title: string;
  description?: string;
  /**
   * The title shown in search results and the browser tab. Empty: "Page |
   * Site", or the site's title on the home page.
   */
  seoTitle?: string;
  /**
   * The image shown when this page is shared. Empty: the site's share
   * image, or else the card drawn with the page name at build time.
   */
  ogImage?: string;
  /** Ask search engines not to list this page; it stays out of the sitemap too. */
  noindex?: boolean;
  /**
   * When set, the page is a blog post: it is listed by the "Blog posts"
   * block, its title is the page name and its summary the description.
   * The date is YYYY-MM-DD.
   */
  post?: { date: string };
  /**
   * On a second-language page: the address of the page it translates
   * ("about-us"). The two home pages count as translations of each other
   * without this field.
   */
  translationOf?: string;
  nodes: SiteNode[];
};

/**
 * One entry of the blog list — built from the post pages (lib/posts.ts).
 * Blocks get it from Render; it is not stored in site.json.
 */
export type PostSummary = {
  slug: string;
  /** The post's address: "/post-name" on the site. */
  href: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  excerpt?: string;
  cover?: Image;
};

/**
 * A block you wrote yourself: the text of a single .tsx file.
 * The block's type is the source's `export default function Name`.
 * In this project it lives in blocks/Custom/<Name>.tsx.
 */
export type CustomBlock = {
  name: string;
  source: string;
};

export type Site = {
  /** Stable id. Storage is keyed by it — meta.title may change. */
  id: string;
  /**
   * Version 1 had no pages (the blocks sat directly in `nodes`); version 3
   * added collections; version 4 keeps the blog posts of this project in a
   * collection of their own.
   */
  version: 4;
  meta: Meta;
  tokens: Tokens;
  /** At least one page; exactly one of them is the home page (slug ""). */
  pages: Page[];
  /**
   * Ids of locked blocks — EDITOR state, not site content.
   *
   * Kept in its own field instead of props so it never ends up in
   * content/site.json: every line there belongs to the site. It is removed
   * when the project is exported.
   */
  locked?: string[];
  /**
   * Your own blocks. In this project they are not in site.json but
   * live as files under blocks/Custom/.
   */
  custom?: CustomBlock[];
  /**
   * Typed content lists: projects, products, team members… Each collection
   * names its fields; in this project every entry is a file of its own,
   * content/collections/<name>/<slug>.json, and site.json keeps only the
   * field list. The blog is one of them too, of the kind "posts": each post
   * is a page in a file of its own.
   */
  collections?: Collection[];
};

/** What a collection field holds. */
export type CollectionFieldType = "text" | "textarea" | "number" | "date" | "image" | "link" | "boolean" | "select";

export type CollectionField = {
  /** The key in each entry ("title", "price"). */
  key: string;
  /** The name shown for the field. */
  label: string;
  type: CollectionFieldType;
  /** The choices of a "select" field. */
  options?: string[];
};

/** One entry: its address-safe name and its values, keyed by field. */
export type CollectionEntry = { slug: string; data: Record<string, unknown> };

export type Collection = {
  /** Lowercase letters, digits and dashes; the folder and the feed are named after it. */
  name: string;
  label: string;
  fields: CollectionField[];
  /** Absent in this project's site.json: each entry is its own file. */
  entries?: CollectionEntry[];
  /** Each entry has a page of its own at /<name>/<slug>. */
  pages?: boolean;
  /**
   * "posts": the blog. Its entries are the site's blog posts, each a page
   * without its slug in a file of its own, content/collections/<name>/<slug>.json
   * (a second-language post in <name>/<lang>/<slug>.json), built at the
   * post's own address ("/<slug>"). It has no fields.
   */
  kind?: "posts";
};

/** An entry as a list block shows it: built from the collection's fields (lib/collections.ts). */
export type CollectionCard = {
  slug: string;
  title: string;
  text?: string;
  image?: Image;
  /** Where the card goes: the entry's link field, or else its own page. */
  href?: string;
  /** The entry's own page, when the collection gives entries pages. */
  page?: string;
  /** The entry's link field, when filled. */
  link?: string;
  /** The other filled fields, as label and text. */
  details: { label: string; value: string }[];
};
