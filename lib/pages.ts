/**
 * Page operations — the editor's pure helpers.
 *
 * Belongs to the studio, does NOT go into the export. Touches neither the
 * browser nor React; every function returns a new Site and does NOT CHANGE
 * the one given. The tests call these directly (tests/pages.test.mjs).
 *
 * Shared blocks: the top menu, the announcement and the footer should be
 * the same on every page. When a new page is opened, these blocks are
 * copied WITH THE SAME ID; a block edited on one page is written to its
 * copies with the same id and type too (writePageNodes). The user
 * does not have to update the menu on four pages one by one. If a copy is
 * deleted from one page, it goes from that page only.
 */
import { newId } from "./id";
import {
  HOME_PAGE,
  LANG_CODE,
  SHARED_TYPES,
  homePage,
  sameLangPages,
  translationPeer,
  langHomePage,
  langLinks,
  secondLang,
  isInSecondLang,
  pageDescription,
  pageTitle,
  pageLang,
  pageImage,
  pagePath,
  slugIssue,
  makeSlug,
  allNodes,
} from "./pages-core.mjs";
import type { Link, Page, Site, SiteNode } from "./types";

export {
  HOME_PAGE,
  homePage,
  sameLangPages,
  translationPeer,
  langHomePage,
  langLinks,
  secondLang,
  isInSecondLang,
  pageDescription,
  pageTitle,
  pageLang,
  pageImage,
  pagePath,
  slugIssue,
  makeSlug,
  allNodes,
};

/** Top menu blocks — the new page's link is added to their `links`. */
const MENU_TYPES = new Set(["HeaderMinimal", "HeaderCentered", "HeaderSplit"]);

const copyFile = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

export function findPage(site: Site, slug: string): Page | undefined {
  return site.pages.find((p) => p.slug === slug);
}

/** Is a block with the same id and type on another page too? */
export function isShared(site: Site, id: string, activeSlug: string): boolean {
  const home = site.pages.find((p) => p.slug === activeSlug)?.nodes.find((n) => n.id === id);
  if (!home) return false;
  return site.pages.some(
    (p) => p.slug !== activeSlug && p.nodes.some((n) => n.id === id && n.type === home.type),
  );
}

/**
 * Writes a page's blocks and carries the shared blocks to the other pages.
 *
 * The match is by id AND type: the id alone is not enough, two
 * hand-written pages may by chance give the same id to different blocks.
 */
export function writePageNodes(site: Site, slug: string, nodes: SiteNode[]): Site {
  const key = (n: SiteNode) => `${n.type}\u0000${n.id}`;
  const updated = new Map(nodes.map((n) => [key(n), n]));

  const pages = site.pages.map((p) => {
    if (p.slug === slug) return { ...p, nodes };
    let changed = false;
    const current = p.nodes.map((n) => {
      const sourceText = updated.get(key(n));
      if (!sourceText || JSON.stringify(sourceText.props) === JSON.stringify(n.props)) return n;
      changed = true;
      return { ...n, props: copyFile(sourceText.props) };
    });
    return changed ? { ...p, nodes: current } : p;
  });
  return { ...site, pages };
}

/**
 * Translates the addresses of Markdown links in the post text ("body"):
 * "[text](/address)". The pattern is the same as the link pattern in
 * lib/rich-text.ts.
 */
export function translateTextLinks(text: string, translate: (href: string) => string): string {
  return text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, href: string) => `[${label}](${translate(href)})`);
}

/** An object carrying an address: a menu link, a button, a service card, a logo… */
type WithPath = { href: string; label?: unknown };

/**
 * The objects carrying addresses in a value — walked in place.
 *
 * Unlabelled ones included: the links of the service card and the logo
 * strip have the shape { title, href } or { image, href }. When only
 * { label, href } was looked for, these links stayed at the old address
 * when a page was renamed.
 */
function walkLinks(value: unknown, visit: (l: WithPath) => void): void {
  if (Array.isArray(value)) return value.forEach((d) => walkLinks(d, visit));
  if (!value || typeof value !== "object") return;
  const o = value as Record<string, unknown>;
  if (typeof o.href === "string") visit(o as WithPath);
  Object.values(o).forEach((d) => walkLinks(d, visit));
}

/** A list item made only of a label and an address (menu, footer). */
function bareLink(d: unknown): d is Link {
  if (!d || typeof d !== "object" || Array.isArray(d)) return false;
  const o = d as Record<string, unknown>;
  return (
    typeof o.label === "string" &&
    typeof o.href === "string" &&
    Object.keys(o).every((k) => k === "label" || k === "href")
  );
}

/** Sayfaya giden adres mi: "/hakkimizda" ya da "/hakkimizda#ekip". */
function pointsToPage(href: string, path: string): boolean {
  return href === path || href.startsWith(`${path}#`) || (path === "/" && href.startsWith("/#"));
}

/**
 * An address usable for a new page: "yeni-sayfa", "yeni-sayfa-2"…
 * If the title cannot be turned into a slug (only symbols), the base
 * "sayfa" is used.
 */
export function freeSlug(site: Site, title: string, baseLang = "sayfa", prefix = ""): string {
  const root = `${prefix}${makeSlug(title) || baseLang}`;
  const filled = site.pages.map((p) => p.slug);
  const code = secondLang(site.meta);
  if (!slugIssue(root, filled, code)) return root;
  for (let i = 2; ; i += 1) {
    const candidate = `${root}-${i}`;
    if (!slugIssue(candidate, filled, code)) return candidate;
  }
}

export type NewPage = {
  title: string;
  slug: string;
  description?: string;
  /** Add this page's link to the top menus. */
  addToMenu: boolean;
  /** If filled, the page is a blog post. */
  post?: { date: string };
  /**
   * Blocks placed between the shared blocks — that is how "Post header" and
   * "Post text" come to a new post. The editor gives their defaults
   * (puck/); this file knows nothing about Puck.
   */
  nodes?: SiteNode[];
};

/**
 * Adds a page. The shared blocks on the home page (menu, announcement,
 * footer) are copied with the same id; the space in between is the
 * user's.
 *
 * "#section" links in the shared blocks become "/#section": those anchors
 * are on the home page. Copied as they were, the menu on the new page
 * would point at a section not on that page. "/#section" goes to the same
 * place on the home page itself too, so the original block gets the same
 * change.
 */
export function addPage(site: Site, updated: NewPage): Site {
  const issue = slugIssue(updated.slug, site.pages.map((p) => p.slug), secondLang(site.meta));
  if (issue) throw new Error(`${issue}: "${updated.slug}"`);

  // The shared blocks come from the home page of the page's own language: an
  // English page gets the English menu.
  const home = (findPage(site, langHomePage(updated.slug, site.meta)) ?? homePage(site)) as Page;
  const homePath = pagePath(home.slug);
  const anchors = new Set(
    home.nodes
      .map((n) => (n.props as { anchorId?: unknown }).anchorId)
      .filter((a): a is string => typeof a === "string" && a.length > 0),
  );
  const sharedId = new Set(
    home.nodes.filter((n) => SHARED_TYPES.includes(n.type)).map((n) => `${n.type}\u0000${n.id}`),
  );
  const isSharedType = (n: SiteNode) => sharedId.has(`${n.type}\u0000${n.id}`);
  const path = pagePath(updated.slug);

  // Prepare the home page's shared blocks: turn anchors into absolute paths,
  // add a link to the menu if asked. The same props go to every copy.
  const ready = new Map<string, SiteNode>();
  for (const n of home.nodes.filter(isSharedType)) {
    const props = copyFile(n.props);
    walkLinks(props, (l) => {
      if (l.href.length > 1 && l.href.startsWith("#") && anchors.has(l.href.slice(1))) {
        l.href = `${homePath}${l.href}`;
      }
    });
    if (updated.addToMenu && MENU_TYPES.has(n.type) && Array.isArray(props.links)) {
      const links = props.links as Link[];
      if (!links.some((l) => l.href === path)) links.push({ label: updated.title, href: path });
    }
    ready.set(`${n.type}\u0000${n.id}`, { ...n, props });
  }

  const max: SiteNode[] = [];
  const alt: SiteNode[] = [];
  for (const n of home.nodes.filter(isSharedType)) {
    (n.type === "Footer" ? alt : max).push(copyFile(ready.get(`${n.type}\u0000${n.id}`) as SiteNode));
  }

  const page: Page = {
    slug: updated.slug,
    title: updated.title,
    ...(updated.description ? { description: updated.description } : {}),
    ...(updated.post ? { post: { date: updated.post.date } } : {}),
    nodes: [...max, ...copyFile(updated.nodes ?? []), ...alt],
  };

  // Every copy of the shared blocks (home page included) gets the new props.
  const pages = site.pages.map((p) => ({
    ...p,
    nodes: p.nodes.map((n) => {
      const h = ready.get(`${n.type}\u0000${n.id}`);
      return h ? copyFile(h) : n;
    }),
  }));
  return { ...site, pages: [...pages, page] };
}

/** The fields the pages panel can change. A field not given stays as it is. */
export type PageChange = {
  title?: string;
  slug?: string;
  description?: string;
  seoTitle?: string;
  ogImage?: string;
  noindex?: boolean;
  /** Whether it is a blog post; given undefined, the page stops being a post. */
  post?: { date: string };
};

/** Optional fields deleted when their key is given but left empty. */
const REMOVABLE = ["description", "seoTitle", "ogImage", "noindex", "post"] as const;

/**
 * Changes the page's name, address, description or search and sharing
 * settings.
 *
 * When the address changes, every link on the site moves to the new
 * address; if its text in the menu matches the page's old name, it takes
 * the new name too. Otherwise when "/hizmetler" became "/hizmetlerimiz",
 * the menu would quietly go to a 404.
 */
export function updatePage(
  site: Site,
  slug: string,
  modified: PageChange,
): Site {
  const old = findPage(site, slug);
  if (!old) return site;
  const code = secondLang(site.meta);
  // The addresses of the two languages' home pages are fixed: the second one's is the language code.
  const newSlug = slug === HOME_PAGE || slug === code ? slug : (modified.slug ?? slug);
  if (newSlug !== slug) {
    const issue = slugIssue(
      newSlug,
      site.pages.filter((p) => p.slug !== slug).map((p) => p.slug),
      code,
    );
    if (issue) throw new Error(`${issue}: "${newSlug}"`);
  }
  const newTitle = modified.title ?? old.title;
  const oldPath = pagePath(slug);
  const newPath = pagePath(newSlug);

  const pages = site.pages.map((p) => {
    const nodes =
      newSlug === slug && newTitle === old.title
        ? p.nodes
        : p.nodes.map((n) => {
            const props = copyFile(n.props);
            let changed = false;
            walkLinks(props, (l) => {
              if (!pointsToPage(l.href, oldPath) || (oldPath === "/" && l.href.startsWith("/#"))) return;
              if (typeof l.label === "string" && l.label === old.title && newTitle !== old.title) {
                l.label = newTitle;
                changed = true;
              }
              if (newPath !== oldPath) {
                l.href = newPath + l.href.slice(oldPath.length);
                changed = true;
              }
            });
            // Let the links in the post text go to the new address too.
            if (newPath !== oldPath && typeof props.body === "string") {
              const body = translateTextLinks(props.body, (href) =>
                pointsToPage(href, oldPath) && !(oldPath === "/" && href.startsWith("/#"))
                  ? newPath + href.slice(oldPath.length)
                  : href,
              );
              if (body !== props.body) {
                props.body = body;
                changed = true;
              }
            }
            return changed ? { ...n, props } : n;
          });
    if (p.slug !== slug) {
      // The translation's link moves to the new address too.
      const bag = newSlug !== slug && p.translationOf === slug ? { translationOf: newSlug } : null;
      return nodes === p.nodes && !bag ? p : { ...p, ...bag, nodes };
    }
    // If the key is given, an empty value is valid too: that is how the description is deleted.
    const options: Partial<Page> = {};
    for (const field of REMOVABLE) {
      const value = field in modified ? modified[field] : p[field];
      (options as Record<string, unknown>)[field] =
        typeof value === "string" ? value.trim() || undefined : value || undefined;
    }
    return { ...p, slug: newSlug, title: newTitle, ...options, nodes };
  });
  return { ...site, pages: pages.map(clear) };
}

/**
 * Moves pages saved with a reserved address ("index", "404"…) to a free
 * address; links on the site go to the new address through updatePage.
 * Runs BEFORE the schema, on raw data (lib/schema.ts): so old records do
 * not fail the schema when the address list grows later.
 *
 * An input whose shape is not recognised is returned as is; let the schema
 * give the error.
 */
export function moveReservedSlugs(raw: unknown): unknown {
  const site = raw as Site;
  if (!site || typeof site !== "object" || !Array.isArray(site.pages)) return raw;
  const toMove = site.pages
    .map((p) => (p && typeof p === "object" ? p.slug : undefined))
    .filter(
      (slug): slug is string =>
        typeof slug === "string" &&
        slug !== HOME_PAGE &&
        slugIssue(slug, [], secondLang(site.meta)) === "pageSlugReserved",
    );
  if (!toMove.length) return raw;
  try {
    let result = site;
    const code = secondLang(site.meta);
    for (const slug of toMove) {
      // "en/index" -> "en/index-sayfa": the page stays in its own language.
      const prefix = isInSecondLang(slug, code) ? `${code}/` : "";
      result = updatePage(result, slug, { slug: freeSlug(result, `${slug.slice(prefix.length)}-sayfa`, "sayfa", prefix) });
    }
    return result;
  } catch {
    return raw;
  }
}

/** Let's not save optional keys whose value is undefined. */
function clear(p: Page): Page {
  if (REMOVABLE.every((field) => p[field] !== undefined || !(field in p))) return p;
  const back = { ...p } as Record<string, unknown>;
  for (const field of REMOVABLE) if (back[field] === undefined) delete back[field];
  return back as Page;
}

/**
 * Deletes the page. The home page cannot be deleted.
 *
 * Links to that page in the menu and footer lists are removed too. Only
 * items made of a label and an address: a card ({ title, text, label,
 * href … }) must not lose all its content because of its link. Fields
 * carrying a single link (button, card) are left alone: the editor shows
 * them as dead links, and the user decides.
 *
 * Markdown links to that page in the post text ("body") turn into plain
 * text: "[ekibimiz](/ekip)" → "ekibimiz". The editor does not look inside
 * the post text; left alone, they would be published without anyone
 * seeing.
 */
export function deletePage(site: Site, slug: string): { site: Site; removed: number } {
  // The second language's home page is not deleted either: that language is removed as a whole (removeSecondLang).
  if (slug === HOME_PAGE || slug === secondLang(site.meta) || !findPage(site, slug)) {
    return { site, removed: 0 };
  }
  const path = pagePath(slug);
  // Each page's copy of the shared blocks is cleaned separately; counted by
  // block id so the user is told ONCE per link.
  const removed = new Set<string>();

  const extract = (value: unknown, block: string): unknown => {
    if (Array.isArray(value)) {
      return value
        .filter((d) => {
          const goTo = bareLink(d) && pointsToPage(d.href, path);
          if (goTo) removed.add(`${block}\u0000${d.label}\u0000${d.href}`);
          return !goTo;
        })
        .map((d) => extract(d, block));
    }
    if (!value || typeof value !== "object") return value;
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [
        k,
        k === "body" && typeof v === "string" ? stripTextLinks(v, block) : extract(v, block),
      ]),
    );
  };
  const stripTextLinks = (text: string, block: string): string =>
    text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (full, label: string, href: string) => {
      if (!pointsToPage(href, path)) return full;
      removed.add(`${block}\u0000${label}\u0000${href}`);
      return label;
    });

  const pages = site.pages
    .filter((p) => p.slug !== slug)
    .map((p) => ({
      ...p,
      // The deleted page's translation is left unlinked; it must not link to a new page opened at the same address.
      ...(p.translationOf === slug ? { translationOf: undefined } : {}),
      nodes: p.nodes.map((n) => ({
        ...n,
        props: extract(n.props, `${n.type}\u0000${n.id}`) as Record<string, unknown>,
      })),
    }));
  return { site: { ...site, pages }, removed: removed.size };
}

/** Moves the page one up or down the list. The home page always first. */
export function movePage(site: Site, slug: string, direction: -1 | 1): Site {
  const i = site.pages.findIndex((p) => p.slug === slug);
  const j = i + direction;
  if (i < 0 || slug === HOME_PAGE || j < 0 || j >= site.pages.length) return site;
  if (site.pages[j].slug === HOME_PAGE) return site;
  const pages = [...site.pages];
  [pages[i], pages[j]] = [pages[j], pages[i]];
  return { ...site, pages };
}

/**
 * The page's blocks for the preview, with links between pages translated.
 *
 * In the studio the site is not at the root: "/hakkimizda" went to the
 * studio's own address and gave a 404. So the preview pages translate the
 * links to their own addresses ("/preview/mimarlik/studyo",
 * "/preview/current?page=studyo"). The blocks and the downloaded project
 * don't see this; there the site is at the root and the addresses work as
 * they are.
 */
export function previewNodes(
  site: Site,
  slug: string,
  path: (targetSlug: string, anchor?: string) => string,
): SiteNode[] {
  const paths = new Map(site.pages.map((p) => [pagePath(p.slug), p.slug]));
  const translate = (href: string): string => {
    if (!href.startsWith("/") || href.startsWith("//")) return href;
    const [pathPart, anchor] = href.split("#");
    const target = paths.get(pathPart.split("?")[0].replace(/(.)\/$/, "$1"));
    if (target === undefined) return href;
    // No need to reopen the page to go to a section of the same page.
    if (target === slug && anchor) return `#${anchor}`;
    return path(target, anchor || undefined);
  };
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(walk);
    if (!value || typeof value !== "object") return value;
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [
        k,
        (k === "href" || k === "logoHref") && typeof v === "string"
          ? translate(v)
          : k === "body" && typeof v === "string"
            ? translateTextLinks(v, translate)
            : walk(v),
      ]),
    );
  };
  const page = findPage(site, slug);
  return (page?.nodes ?? []).map((n) => {
    // The header logo goes to the home page ("/") even without data; in the
    // preview that address would be the studio's own home page. On a bilingual
    // site, the home page of the page's own language. The default is written
    // out here so it gets translated to the preview address like the other
    // links.
    const props =
      HEADER_BLOCKS.has(n.type) && !(typeof n.props.logoHref === "string" && n.props.logoHref.trim())
        ? { ...n.props, logoHref: pagePath(langHomePage(slug, site.meta)) }
        : n.props;
    return { ...n, props: walk(props) as SiteNode["props"] };
  });
}

/** Logosu ana sayfaya giden bloklar (blocks/Header). */
const HEADER_BLOCKS = new Set(["HeaderMinimal", "HeaderSplit", "HeaderCentered"]);

/* ---------------------------------------------------------- iki dil */

/** Top menu and announcement: the language switch is placed after these. */
const TOP_TYPES = new Set(["Announcement", ...MENU_TYPES]);

/**
 * Copies blocks with new ids. If the id and type stayed the same, the two
 * languages' blocks would count as shared and be written to each other
 * (writePageNodes): a user fixing the English menu would change the
 * Turkish one too. The same source id gets the same new id; a language's
 * own shared blocks stay shared among themselves.
 */
function regenerateIds(
  nodes: SiteNode[],
  map: Map<string, string>,
  makeId: (type: string) => string,
): SiteNode[] {
  return nodes.map((n) => {
    const key = `${n.type}\u0000${n.id}`;
    if (!map.has(key)) map.set(key, makeId(n.type));
    return { ...copyFile(n), id: map.get(key) as string };
  });
}

const defaultId = (type: string) => `${type}-${newId()}`;

/**
 * Turns the links of second-language pages that point at primary pages
 * with a translation into links to the translation: "/hakkimizda" in the
 * English menu becomes "/en/about". A link to a page without a translation
 * stays as it is (goes to the Turkish page); the editor does not flag it
 * separately.
 */
export function updateSecondLangLinks(site: Site): Site {
  const code = secondLang(site.meta);
  if (!code) return site;
  const alternates = new Map<string, string>();
  for (const p of site.pages) {
    if (isInSecondLang(p.slug, code)) continue;
    const es = translationPeer(site.pages, p.slug, site.meta);
    if (es !== null) alternates.set(pagePath(p.slug), pagePath(es));
  }
  if (!alternates.size) return site;
  const translate = (href: string): string => {
    if (!href.startsWith("/") || href.startsWith("//")) return href;
    const cutAt = href.search(/[?#]/);
    const path = cutAt === -1 ? href : href.slice(0, cutAt);
    const target = alternates.get(path);
    return target === undefined ? href : target + (cutAt === -1 ? "" : href.slice(cutAt));
  };
  let changed = false;
  const pages = site.pages.map((p) => {
    if (!isInSecondLang(p.slug, code)) return p;
    const nodes = p.nodes.map((n) => {
      const props = copyFile(n.props);
      let bu = false;
      walkLinks(props, (l) => {
        const updated = translate(l.href);
        if (updated !== l.href) {
          l.href = updated;
          bu = true;
        }
      });
      if (typeof props.logoHref === "string" && translate(props.logoHref) !== props.logoHref) {
        props.logoHref = translate(props.logoHref);
        bu = true;
      }
      if (typeof props.body === "string") {
        const body = translateTextLinks(props.body, translate);
        if (body !== props.body) {
          props.body = body;
          bu = true;
        }
      }
      if (!bu) return n;
      changed = true;
      return { ...n, props };
    });
    return { ...p, nodes };
  });
  return changed ? { ...site, pages } : site;
}

export type SecondLangOptions = {
  /**
   * The language switch block (with its defaults; the editor gives them
   * from Puck). If given, it is placed as a shared block under the menu on
   * the pages in the site's language, and a copy goes to the second
   * language's home page too.
   */
  langPicker?: SiteNode;
  /** Produces a new block id; the tests give a fixed id. */
  makeId?: (type: string) => string;
};

/**
 * Adds a second language to the site: that language's home page ("/en")
 * opens as a copy of the primary home page, and the texts wait for the
 * user's translation. Its header (logo) goes to that language's home page.
 *
 * Throws if the code is invalid, equal to the site's language, or a page
 * already exists at that address (the editor translates the key).
 */
export function addSecondLang(site: Site, code: string, options: SecondLangOptions = {}): Site {
  if (!LANG_CODE.test(code) || !secondLang({ ...site.meta, altLang: code })) {
    throw new Error("altLangInvalid");
  }
  if (secondLang(site.meta)) throw new Error("altLangExists");
  if (site.pages.some((p) => isInSecondLang(p.slug, code))) throw new Error("altLangTaken");
  // A collection whose entries have pages at /<name>/ holds that address too.
  if ((site.collections ?? []).some((c) => c.pages && c.name === code)) throw new Error("altLangTakenByEntries");
  const makeId = options.makeId ?? defaultId;

  // 1. The language switch, on every page in the site's language with the same id (a shared block).
  let pages = site.pages;
  if (options.langPicker && !site.pages.some((p) => p.nodes.some((n) => n.type === "LanguageSwitch"))) {
    const selector = options.langPicker;
    pages = pages.map((p) => {
      const lastTop = p.nodes.reduce((last, n, i) => (TOP_TYPES.has(n.type) ? i : last), -1);
      const nodes = [...p.nodes];
      nodes.splice(lastTop + 1, 0, copyFile(selector));
      return { ...p, nodes };
    });
  }

  // 2. The second language's home page: a copy of the primary one, with new ids.
  const home = (pages.find((p) => p.slug === HOME_PAGE) ?? pages[0]) as Page;
  const path = pagePath(code);
  const nodes = regenerateIds(home.nodes, new Map(), makeId).map((n) => {
    // "/#section" links to the page's own sections become "/en#section".
    const props = n.props;
    walkLinks(props, (l) => {
      if (l.href === "/") l.href = path;
      else if (l.href.startsWith("/#")) l.href = `${path}${l.href.slice(1)}`;
    });
    if (HEADER_BLOCKS.has(n.type)) {
      const logo = typeof props.logoHref === "string" ? props.logoHref.trim() : "";
      if (!logo || logo === "/") props.logoHref = path;
    }
    return n;
  });
  const { description, seoTitle, ogImage } = home;
  const second: Page = {
    slug: code,
    title: home.title,
    ...(description ? { description } : {}),
    ...(seoTitle ? { seoTitle } : {}),
    ...(ogImage ? { ogImage } : {}),
    nodes,
  };
  const primaryIndex = pages.indexOf(home);
  return {
    ...site,
    meta: { ...site.meta, altLang: code },
    pages: [...pages.slice(0, primaryIndex + 1), second, ...pages.slice(primaryIndex + 1)],
  };
}

/**
 * Removes the second language: all that language's pages go, and the
 * language switch blocks too (they have nothing to show on a
 * one-language site).
 */
export function removeSecondLang(site: Site): Site {
  const code = secondLang(site.meta);
  const { altLang: _oldFocus, ...meta } = site.meta;
  const pages = site.pages
    .filter((p) => !isInSecondLang(p.slug, code))
    .map((p) => {
      const nodes = p.nodes.filter((n) => n.type !== "LanguageSwitch");
      const { translationOf: _bag, ...back } = p;
      return nodes.length === p.nodes.length && _bag === undefined ? p : { ...back, nodes };
    });
  return { ...site, meta, pages };
}

/**
 * Opens the second-language translation of a page in the site's language:
 * the content is copied (with new ids), and the menu and footer become
 * those of the second language's home page. The address is "en/<address>";
 * "-2" is added if taken. Returns the new page's address. If a translation
 * already exists, returns that, and the site does not change.
 */
export function createTranslation(
  site: Site,
  slug: string,
  options: { makeId?: (type: string) => string } = {},
): { site: Site; slug: string } {
  const code = secondLang(site.meta);
  const sourceText = findPage(site, slug);
  if (!code || !sourceText || isInSecondLang(slug, code)) throw new Error("translationSource");
  const present = translationPeer(site.pages, slug, site.meta);
  if (present !== null) return { site, slug: present };
  if (slug === HOME_PAGE) throw new Error("translationSource");
  const makeId = options.makeId ?? defaultId;

  const secondHome = findPage(site, code);
  const primaryHome = homePage(site) as Page;
  // The primary home page's shared blocks -> their counterparts on the second
  // language's home page (same type, same position). A block not found is
  // copied.
  const sharedCounterpart = new Map<string, SiteNode>();
  if (secondHome) {
    const order = (nodes: SiteNode[], type: string) => nodes.filter((n) => n.type === type);
    for (const type of SHARED_TYPES) {
      const b = order(primaryHome.nodes, type);
      const i = order(secondHome.nodes, type);
      b.forEach((n, k) => {
        if (i[k]) sharedCounterpart.set(`${n.type}\u0000${n.id}`, i[k]);
      });
    }
  }
  const map = new Map<string, string>();
  const nodes = sourceText.nodes.map((n) => {
    const es = sharedCounterpart.get(`${n.type}\u0000${n.id}`);
    return es ? copyFile(es) : regenerateIds([n], map, makeId)[0];
  });

  const newSlug = freeSlug(site, slug, "sayfa", `${code}/`);
  const { description, seoTitle, ogImage, post, noindex } = sourceText;
  const page: Page = {
    slug: newSlug,
    title: sourceText.title,
    ...(description ? { description } : {}),
    ...(seoTitle ? { seoTitle } : {}),
    ...(ogImage ? { ogImage } : {}),
    ...(noindex ? { noindex } : {}),
    ...(post ? { post: { ...post } } : {}),
    translationOf: slug,
    nodes,
  };
  // At the end of the second language's pages, so the language order is kept.
  const lastSecond = site.pages.reduce((last, p, i) => (isInSecondLang(p.slug, code) ? i : last), -1);
  const pages = [...site.pages];
  pages.splice(lastSecond === -1 ? pages.length : lastSecond + 1, 0, page);
  return { site: updateSecondLangLinks({ ...site, pages }), slug: newSlug };
}
