import { useState } from "react";
import { type Lang, ui } from "@/lib/i18n";
import {
  HOME_PAGE,
  type PageChange,
  type NewPage,
  sameLangPages,
  freeSlug,
  translationPeer,
  secondLang,
  isInSecondLang,
  pageTitle,
  pageLang,
  deletePage,
  pagePath,
  slugIssue,
} from "@/lib/pages";
import { isLangHomePage } from "@/lib/pages-core.mjs";
import { usePages } from "@/lib/pages-store";
import { langName } from "@/blocks/LanguageSwitch/LanguageSwitch";
import type { Page, Site, SiteNode } from "@/lib/types";
import { articleConfig, postHeaderConfig } from "@/puck/blog.config";
import { buttonClass, primaryButtonClass } from "./edit-utils";
import { ArrowDownIcon, SettingsIcon } from "./icons";
import { newId } from "@/lib/id";

/**
 * Pages panel — add, select, rename, change the address, reorder, delete.
 *
 * Page operations live in lib/pages.ts; the panel only holds the forms and
 * checks the address before sending it (slugProblem). So a wrong address
 * never reaches the canvas, and the user sees the problem while typing.
 *
 * The title and description limits match the schema (60 / 160): a record
 * over the limit would be unreadable on the next open (the same lesson as
 * in MetaPanel).
 */
const LIMIT = { title: 60, description: 160 };
const MENU_TYPES = ["HeaderMinimal", "HeaderCentered", "HeaderSplit"];

const section = "border-b border-[#ececee] px-5 py-5";
const rowLabel = "text-[12px] text-[#18181b]";
const hint = "text-[11px] leading-snug text-[#8b949e]";
const error = "text-[11px] leading-snug text-[#a12a2a]";
const control =
  "w-full rounded border border-[#e4e4e7] bg-white px-2 py-1.5 text-[13px] text-[#18181b] outline-none focus:border-[#6366f1] focus:ring-2 focus:ring-[#6366f1]/15 disabled:bg-[#f1f3f5] disabled:text-[#71717a]";
const smallButton =
  "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#71717a] hover:bg-[#f4f4f5] hover:text-[#18181b] disabled:opacity-30 disabled:hover:bg-transparent aria-expanded:bg-[#eef2ff] aria-expanded:text-[#4338ca]";

type Draft = {
  title: string;
  slug: string;
  description: string;
  seoTitle: string;
  ogImage: string;
  noindex: boolean;
  /** Whether it is a blog post, and its date (YYYY-MM-DD). */
  post: boolean;
  date: string;
};

/** Today's date in the user's local time: 2026-03-14. */
function today(): string {
  const d = new Date();
  const pad2 = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** "tr-TR" -> "tr". */
const baseLang = (code: string) => code.toLowerCase().split("-")[0];

const EMPTY_DRAFT: Draft = {
  title: "",
  slug: "",
  description: "",
  seoTitle: "",
  ogImage: "",
  noindex: false,
  post: false,
  date: "",
};

/**
 * The blocks of a new post: the post header and the post text.
 *
 * The back link goes to the page the list is on (whichever page has the
 * "Blog posts" block); to the home page if there is no list yet. The label
 * is in the site's language, because visitors will see it.
 */
function postBlocks(site: Site, slug: string): SiteNode[] {
  // On a bilingual site, the list in the post's own language and a label in that language.
  const list = sameLangPages(site.pages, slug, site.meta).find((p) => p.nodes.some((n) => n.type === "BlogList"));
  const tr = pageLang(slug, site.meta).toLowerCase().startsWith("tr");
  const makeId = (type: string) => `${type}-${newId()}`;
  return [
    {
      id: makeId("PostHeader"),
      type: "PostHeader",
      props: {
        ...postHeaderConfig.defaultProps,
        backLink: {
          label: tr ? "Tüm yazılar" : "All posts",
          href: pagePath(list?.slug ?? (isInSecondLang(slug, secondLang(site.meta)) ? (secondLang(site.meta) as string) : HOME_PAGE)),
        },
      },
    },
    { id: makeId("Article"), type: "Article", props: { ...articleConfig.defaultProps } },
  ];
}

/**
 * Title, address and description fields — shared by the add and edit
 * forms. Search and sharing settings only when editing (`detail`): when
 * opening a new page the things to ask are its name and address; the rest
 * works fine with the defaults.
 */
function PageForm({
  lang,
  site,
  draft,
  isHomePage,
  prefix = "",
  issue,
  detail = false,
  onChange,
  onSlugInput,
}: {
  lang: Lang;
  site: Site;
  draft: Draft;
  /** A language's home page (its address is fixed). */
  isHomePage: boolean;
  /**
   * The language prefix of the address ("en/") on a page in the second
   * language. Only what follows it is typed in the box; so the prefix
   * cannot be deleted and the page cannot slip into the other language.
   */
  prefix?: string;
  issue: string | null;
  detail?: boolean;
  onChange: (t: Draft) => void;
  onSlugInput: (slug: string) => void;
}) {
  // Show what will be used in place of an empty field as a placeholder.
  const defaultTitle = pageTitle(site, { slug: draft.slug, title: draft.title });
  const code = secondLang(site.meta);
  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1">
        <span className={rowLabel}>{ui(lang, "pageTitleLabel")}</span>
        <input
          className={control}
          maxLength={LIMIT.title}
          value={draft.title}
          placeholder={ui(lang, "pageNewTitle")}
          onChange={(e) => onChange({ ...draft, title: e.currentTarget.value })}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className={rowLabel}>{ui(lang, "pageSlugLabel")}</span>
        <span className="flex items-center gap-1">
          <span className="shrink-0 text-[13px] text-[#71717a]">/{prefix}</span>
          <input
            className={control}
            value={isHomePage ? "" : draft.slug.slice(prefix.length)}
            disabled={isHomePage}
            spellCheck={false}
            autoCapitalize="off"
            onChange={(e) => onSlugInput(prefix + e.currentTarget.value)}
          />
        </span>
        {isHomePage ? (
          <span className={hint}>
            {code && draft.slug === code
              ? ui(lang, "pageAltHomeSlug", { name: langName(code), code: code })
              : ui(lang, "pageHomeSlug")}
          </span>
        ) : issue ? (
          <span className={error}>{issue}</span>
        ) : (
          <span className={hint}>{ui(lang, "pageSlugHint")}</span>
        )}
      </label>
      <label className="flex flex-col gap-1">
        <span className={rowLabel}>{ui(lang, "pageDescLabel")}</span>
        <textarea
          className={`${control} min-h-[60px]`}
          maxLength={LIMIT.description}
          value={draft.description}
          onChange={(e) => onChange({ ...draft, description: e.currentTarget.value })}
        />
        <span className={hint}>{ui(lang, "pageDescHint")}</span>
      </label>
      {!isHomePage ? (
        <div className="flex flex-col gap-2">
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={draft.post}
              onChange={(e) =>
                onChange({
                  ...draft,
                  post: e.currentTarget.checked,
                  date: draft.date || today(),
                })
              }
            />
            <span className="flex flex-col gap-0.5">
              <span className={rowLabel}>{ui(lang, "pagePostLabel")}</span>
              <span className={hint}>{ui(lang, "pagePostHint")}</span>
            </span>
          </label>
          {draft.post ? (
            <label className="flex flex-col gap-1 pl-6">
              <span className={rowLabel}>{ui(lang, "pagePostDate")}</span>
              <input
                type="date"
                className={control}
                value={draft.date}
                required
                onChange={(e) => onChange({ ...draft, date: e.currentTarget.value })}
              />
            </label>
          ) : null}
        </div>
      ) : null}
      {detail ? (
        <fieldset className="flex flex-col gap-3 border-t border-[#ececee] pt-3">
          <legend className="pr-2 text-[11px] font-semibold uppercase tracking-wide text-[#71717a]">
            {ui(lang, "pageSeoLegend")}
          </legend>
          <label className="flex flex-col gap-1">
            <span className={rowLabel}>{ui(lang, "pageSeoTitleLabel")}</span>
            <input
              className={control}
              maxLength={LIMIT.title}
              value={draft.seoTitle}
              placeholder={defaultTitle}
              onChange={(e) => onChange({ ...draft, seoTitle: e.currentTarget.value })}
            />
            <span className={hint}>{ui(lang, "pageSeoTitleHint")}</span>
          </label>
          <label className="flex flex-col gap-1">
            <span className={rowLabel}>{ui(lang, "pageOgLabel")}</span>
            <input
              className={control}
              value={draft.ogImage}
              placeholder={site.meta.ogImage || "https://..."}
              spellCheck={false}
              autoCapitalize="off"
              onChange={(e) => onChange({ ...draft, ogImage: e.currentTarget.value })}
            />
            <span className={hint}>{ui(lang, "pageOgHint")}</span>
          </label>
          {!isHomePage ? (
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={draft.noindex}
                onChange={(e) => onChange({ ...draft, noindex: e.currentTarget.checked })}
              />
              <span className="flex flex-col gap-0.5">
                <span className={rowLabel}>{ui(lang, "pageNoindexLabel")}</span>
                <span className={hint}>{ui(lang, "pageNoindexHint")}</span>
              </span>
            </label>
          ) : null}
        </fieldset>
      ) : null}
    </div>
  );
}

export function PagesPanel({
  lang,
  site,
  currentSite,
  activeSlug,
  onSelect,
  onAdd,
  onUpdate,
  onDelete,
  onMove,
  onTranslate,
  onClose,
}: {
  lang: Lang;
  site: Site;
  /**
   * The latest state on the canvas. `site` is enough for the page list, but
   * the open page's blocks are not written to it on every key press; the
   * links counted before deleting must be current.
   */
  currentSite: () => Site;
  activeSlug: string;
  onSelect: (slug: string) => void;
  onAdd: (updated: NewPage) => void;
  onUpdate: (slug: string, change: PageChange) => void;
  onDelete: (slug: string) => void;
  onMove: (slug: string, direction: -1 | 1) => void;
  /** Open the page's version in the second language (on a bilingual site). */
  onTranslate?: (slug: string) => void;
  onClose: () => void;
}) {
  const baseName = lang === "tr" ? "sayfa" : "page";
  // Block counts are live: when a block is added to the open page, the panel should see it too.
  const summary = usePages();
  const blockCount = (p: Page) => summary.pages.find((o) => o.slug === p.slug)?.blocks ?? p.nodes.length;
  /** The slug of the page being edited; null: the edit form is closed. */
  const [editingSlug, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [adding, setAdding] = useState<Draft | null>(null);
  // Until the user types the address themselves, it is derived from the title.
  const [slugManual, setSlugManual] = useState(false);
  const [addToMenu, setAddToMenu] = useState(true);
  const code = secondLang(site.meta);
  const prefixOf = (slug: string) => (code && isInSecondLang(slug, code) && slug !== code ? `${code}/` : "");

  // The menu is looked for on the home page of the new page's own language.
  const addingPrefix = adding ? prefixOf(adding.slug) : "";
  const hasMenu = currentSite()
    .pages.find((p) => p.slug === (addingPrefix && code ? code : HOME_PAGE))
    ?.nodes.some((n) => MENU_TYPES.includes(n.type));
  const otherSlugs = (except: string | null) =>
    site.pages.map((p) => p.slug).filter((s) => s !== except);
  const issueText = (slug: string, except: string | null) => {
    const key = slugIssue(slug, otherSlugs(except), code);
    return key ? ui(lang, key) : null;
  };

  const openAdd = () => {
    setEditing(null);
    setSlugManual(false);
    setAddToMenu(true);
    setAdding({ ...EMPTY_DRAFT, slug: freeSlug(site, "", baseName) });
  };

  const add = () => {
    if (!adding || issueText(adding.slug, null)) return;
    const isPost = adding.post && DATE.test(adding.date);
    onAdd({
      title: adding.title.trim() || ui(lang, "pageNewTitle"),
      slug: adding.slug,
      description: adding.description.trim() || undefined,
      addToMenu: Boolean(hasMenu) && addToMenu,
      ...(isPost ? { post: { date: adding.date }, nodes: postBlocks(currentSite(), adding.slug) } : {}),
    });
    setAdding(null);
  };

  const openEdit = (p: Page) => {
    setAdding(null);
    setEditing(p.slug);
    setDraft({
      title: p.title,
      slug: p.slug,
      description: p.description ?? "",
      seoTitle: p.seoTitle ?? "",
      ogImage: p.ogImage ?? "",
      noindex: Boolean(p.noindex),
      post: Boolean(p.post),
      date: p.post?.date ?? "",
    });
  };

  const save = (p: Page) => {
    const isHomePage = isLangHomePage(p.slug, site.meta);
    if (!isHomePage && issueText(draft.slug, p.slug)) return;
    onUpdate(p.slug, {
      title: draft.title.trim() || p.title,
      slug: isHomePage ? undefined : draft.slug,
      description: draft.description.trim() || undefined,
      seoTitle: draft.seoTitle.trim() || undefined,
      ogImage: draft.ogImage.trim() || undefined,
      noindex: !isHomePage && draft.noindex ? true : undefined,
      post: !isHomePage && draft.post && DATE.test(draft.date) ? { date: draft.date } : undefined,
    });
    setEditing(null);
  };

  const remove = (p: Page) => {
    // Say beforehand how many links will go: the link in the menu is deleted too.
    const { removed } = deletePage(currentSite(), p.slug);
    const question = removed
      ? ui(lang, "pageDeleteConfirmLinks", { title: p.title, count: removed })
      : ui(lang, "pageDeleteConfirm", { title: p.title });
    if (!window.confirm(question)) return;
    if (editingSlug === p.slug) setEditing(null);
    onDelete(p.slug);
  };

  return (
    <aside className="kiln-panel flex h-full w-full flex-col overflow-y-auto bg-white">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-[#ececee] bg-white/95 px-5 py-3.5 backdrop-blur">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#18181b]">{ui(lang, "pagesTitle")}</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-2.5 py-1 text-[12px] font-medium text-[#71717a] hover:bg-[#f4f4f5] hover:text-[#18181b]"
        >
          {ui(lang, "close")}
        </button>
      </header>

      <ul className="border-b border-[#ececee]">
        {site.pages.map((p, i) => {
          const active = p.slug === activeSlug;
          const isHomePage = p.slug === HOME_PAGE;
          // A language's home page: its address is fixed. The second language's one is still not deleted.
          const isLangHome = isLangHomePage(p.slug, site.meta);
          const inSecond = Boolean(code) && isInSecondLang(p.slug, code);
          const es = code ? translationPeer(site.pages, p.slug, site.meta) : null;
          const peerPage = es === null ? undefined : site.pages.find((q) => q.slug === es);
          const isEditing = editingSlug === p.slug;
          return (
            <li
              key={p.slug || "/"}
              className={`border-b border-[#f0f0f2] last:border-b-0 ${active ? "bg-[#f7f8ff] shadow-[inset_3px_0_0_#6366f1]" : ""}`}
            >
              <div className="flex items-center gap-0.5 px-3 py-2">
                <button
                  type="button"
                  className="flex min-w-0 flex-1 flex-col items-start gap-0.5 rounded-lg px-2 py-1.5 text-left hover:bg-black/[0.03]"
                  aria-current={active ? "page" : undefined}
                  onClick={() => onSelect(p.slug)}
                >
                  <span className="flex w-full min-w-0 items-center gap-2">
                    <span className={`min-w-0 truncate text-[13px] text-[#18181b] ${active ? "font-semibold" : ""}`}>
                      {p.title}
                    </span>
                    {active ? (
                      <span className="shrink-0 rounded-full bg-[#e0e7ff] px-2 py-0.5 text-[10px] font-medium text-[#4338ca]">
                        {ui(lang, "pageEditing")}
                      </span>
                    ) : null}
                  </span>
                  <span className="block w-full truncate text-[11px] text-[#a1a1aa]">
                    {code ? `${(inSecond ? code : baseLang(site.meta.lang)).toUpperCase()} · ` : ""}
                    {pagePath(p.slug)} · {ui(lang, "pageBlocks", { count: blockCount(p) })}
                    {p.post ? ` · ${ui(lang, "pagePostBadge")}` : ""}
                  </span>
                </button>
                {/* The home page always comes first: it cannot be moved or deleted. */}
                {!isHomePage ? (
                  <>
                    <button
                      type="button"
                      className={smallButton}
                      aria-label={ui(lang, "pageMoveUp")}
                      title={ui(lang, "pageMoveUp")}
                      // The home page may not be at the start of the list (hand-written or an
                      // old record); a move does not take the home page's place.
                      disabled={i === 0 || site.pages[i - 1].slug === HOME_PAGE}
                      onClick={() => onMove(p.slug, -1)}
                    >
                      <ArrowDownIcon size={15} className="rotate-180" />
                    </button>
                    <button
                      type="button"
                      className={smallButton}
                      aria-label={ui(lang, "pageMoveDown")}
                      title={ui(lang, "pageMoveDown")}
                      disabled={i === site.pages.length - 1 || site.pages[i + 1].slug === HOME_PAGE}
                      onClick={() => onMove(p.slug, 1)}
                    >
                      <ArrowDownIcon size={15} />
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  className={smallButton}
                  aria-expanded={isEditing}
                  aria-label={ui(lang, "pageEdit")}
                  title={ui(lang, "pageEdit")}
                  onClick={() => (isEditing ? setEditing(null) : openEdit(p))}
                >
                  <SettingsIcon size={15} />
                </button>
              </div>

              {isEditing ? (
                <div className="flex flex-col gap-3 px-4 pb-4">
                  <PageForm
                    lang={lang}
                    site={site}
                    draft={draft}
                    isHomePage={isLangHome}
                    prefix={prefixOf(p.slug)}
                    detail
                    issue={isLangHome ? null : issueText(draft.slug, p.slug)}
                    onChange={setDraft}
                    onSlugInput={(slug) => setDraft({ ...draft, slug })}
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className={primaryButtonClass}
                      disabled={
                        !isLangHome &&
                        (Boolean(issueText(draft.slug, p.slug)) || (draft.post && !DATE.test(draft.date)))
                      }
                      onClick={() => save(p)}
                    >
                      {ui(lang, "pageSave")}
                    </button>
                    <button type="button" className={buttonClass} onClick={() => setEditing(null)}>
                      {ui(lang, "pageCancel")}
                    </button>
                    {!isLangHome ? (
                      <button
                        type="button"
                        className="ml-auto rounded px-2 py-1 text-[12px] text-[#a12a2a] hover:bg-[#fbeaea]"
                        onClick={() => remove(p)}
                      >
                        {ui(lang, "pageDelete")}
                      </button>
                    ) : null}
                  </div>
                  {/*
                    Its version in the other language: if there is one, a switch to it,
                    otherwise an open button (only on a page in the site's language; the
                    translation opens in the second language). A page in the second
                    language says what it is a translation of.
                  */}
                  {code ? (
                    <div className="flex flex-col items-start gap-1 border-t border-[#ececee] pt-3">
                      {inSecond ? (
                        <span className={hint}>
                          {peerPage
                            ? ui(lang, "pageTranslationOf", { name: langName(code), title: peerPage.title })
                            : ui(lang, "pageNoTranslation")}
                        </span>
                      ) : null}
                      {peerPage ? (
                        <button type="button" className={buttonClass} onClick={() => onSelect(peerPage.slug)}>
                          {ui(lang, "pageOpenTranslation", { name: langName(inSecond ? baseLang(site.meta.lang) : code) })}
                        </button>
                      ) : !inSecond && !isHomePage && onTranslate ? (
                        <button type="button" className={buttonClass} onClick={() => onTranslate(p.slug)}>
                          {ui(lang, "pageTranslate", { name: langName(code) })}
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      <div className={section}>
        {adding ? (
          <div className="flex flex-col gap-3">
            <PageForm
              lang={lang}
              site={site}
              draft={adding}
              isHomePage={false}
              prefix={addingPrefix}
              issue={issueText(adding.slug, null)}
              onChange={(t) => {
                // Posts are not added to the menu: their list lives on the blog page.
                // The user can still tick the box if they want.
                if (t.post !== adding.post) setAddToMenu(!t.post);
                setAdding(slugManual ? t : { ...t, slug: freeSlug(site, t.title, baseName, addingPrefix) });
              }}
              onSlugInput={(slug) => {
                setSlugManual(true);
                setAdding({ ...adding, slug });
              }}
            />
            {code ? (
              <fieldset className="flex flex-col gap-1">
                <legend className={rowLabel}>{ui(lang, "pageLangLabel")}</legend>
                <div className="flex gap-3">
                  {[baseLang(site.meta.lang), code].map((locale, k) => (
                    <label key={locale} className="flex items-center gap-1.5 text-[13px] text-[#18181b]">
                      <input
                        type="radio"
                        name="yeni-sayfa-dili"
                        checked={(k === 1) === Boolean(addingPrefix)}
                        onChange={() => {
                          const prefix = k === 1 ? `${code}/` : "";
                          const body = adding.slug.slice(addingPrefix.length);
                          setAdding({
                            ...adding,
                            slug: slugManual ? prefix + body : freeSlug(site, adding.title, baseName, prefix),
                          });
                        }}
                      />
                      {langName(locale)}
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : null}
            {hasMenu ? (
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={addToMenu}
                  onChange={(e) => setAddToMenu(e.currentTarget.checked)}
                />
                <span className={rowLabel}>{ui(lang, "pageAddToMenu")}</span>
              </label>
            ) : null}
            <div className="flex items-center gap-2">
              <button
                type="button"
                className={primaryButtonClass}
                disabled={Boolean(issueText(adding.slug, null)) || (adding.post && !DATE.test(adding.date))}
                onClick={add}
              >
                {ui(lang, "pageCreate")}
              </button>
              <button type="button" className={buttonClass} onClick={() => setAdding(null)}>
                {ui(lang, "pageCancel")}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className={`${buttonClass} w-full`} onClick={openAdd}>
            {ui(lang, "pageAdd")}
          </button>
        )}
      </div>

      <p className={`px-5 py-5 ${hint}`}>{ui(lang, "pageSharedNote")}</p>
    </aside>
  );
}
