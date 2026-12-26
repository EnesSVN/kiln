import { type Config, type Overrides, createUsePuck, useGetPuck } from "@puckeditor/core";
import { useState } from "react";
import { THUMBNAILS } from "@/generated/thumbnails.mjs";
import { hasClientScript } from "./client-script";
import { BlockBoundary } from "@/lib/block-boundary";
import type { CompiledBlock } from "@/lib/custom-block";
import { customRespUsage } from "@/lib/custom-block-core.mjs";
import { useCustomCss } from "@/lib/custom-store";
import { appearanceAttributes } from "@/lib/appearance";
import { useReplayState } from "@/lib/replay-store";
import {
  BLOCK_DESCRIPTIONS,
  LABELS,
  CATEGORY,
  type Lang,
  ui,
} from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { isLocked, toggleLock, useLockedIds } from "@/lib/lock-store";
import { EmptyState, SharedOnlyBlocks } from "./EmptyState";
import { DEFAULTS_TR, mergeDefaults } from "./defaults-tr";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { AppearanceField } from "./fields/AppearanceField";
import { ImageField } from "./fields/ImageField";
import { LinkField } from "./fields/LinkField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";
import { useThemeTokens } from "@/lib/theme-store";
import { SHARED_TYPES } from "@/lib/pages-core.mjs";
import { tokensToCss } from "@/lib/tokens";
import { aboutConfig } from "./about.config";
import { announcementConfig } from "./announcement.config";
import { beforeAfterConfig } from "./before-after.config";
import { articleConfig, blogListConfig, postHeaderConfig } from "./blog.config";
import { bookingConfig } from "./booking.config";
import { carouselConfig } from "./carousel.config";
import { comparisonConfig } from "./comparison.config";
import { contactConfig } from "./contact.config";
import { countdownConfig } from "./countdown.config";
import { ctaConfig } from "./cta.config";
import { faqConfig } from "./faq.config";
import { featuresConfig } from "./features.config";
import { footerConfig } from "./footer.config";
import { galleryConfig } from "./gallery.config";
import { headerCenteredConfig } from "./header-centered.config";
import { headerSplitConfig } from "./header-split.config";
import { headerMinimalConfig } from "./header.config";
import { heroFullConfig } from "./hero-full.config";
import { heroTextConfig } from "./hero-text.config";
import { heroSplitConfig } from "./hero.config";
import { languageSwitchConfig } from "./language-switch.config";
import { locationConfig } from "./location.config";
import { logoStripConfig } from "./logo-strip.config";
import { newsletterConfig } from "./newsletter.config";
import { buttonConfig, headingConfig, paragraphConfig, pictureConfig } from "./basic.config";
import { collectionListConfig } from "./collection.config";
import { columnsConfig } from "./columns.config";
import { priceListConfig } from "./price-list.config";
import { pricingConfig } from "./pricing.config";
import { servicesConfig } from "./services.config";
import { statsConfig } from "./stats.config";
import { stepsConfig } from "./steps.config";
import { teamConfig } from "./team.config";
import { testimonialsConfig } from "./testimonials.config";
import { videoConfig } from "./video.config";
import { whatsappConfig } from "./whatsapp.config";

/** usePuck with a selector: without one it redraws on every change (Puck warns). */
const usePuck = createUsePuck();

/**
 * Animations are off on the canvas.
 *
 * Puck's canvas is inside an iframe and the iframe itself DOES NOT SCROLL —
 * the outer container scrolls. So a block below the iframe's first screen
 * never fires its IntersectionObserver and stays at opacity:0 forever.
 * Since every block wraps its content in <Reveal> (rule 4), this made the
 * editor unusable.
 *
 * Blocks cannot know about Puck (rule 1), so the fix is on the canvas:
 * here we turn the animation off visually. The real animation shows in
 * /preview. A "play animation" button could be added in phase 5.
 */
const CANVAS_CSS = `
[data-anim] {
  opacity: 1 !important;
  transform: none !important;
  filter: none !important;
  transition: none !important;
}
`;

/**
 * The CSS used during playback.
 *
 * We define the transition rule again here because the rule in globals.css
 * depends on the `.js` class, and the iframe's own <html> does not have
 * that class.
 */
const REPLAY_TRANSITION_CSS = `
[data-anim] {
  transition-property: opacity, transform, filter;
  transition-duration: var(--d, 500ms);
  transition-delay: var(--delay, 0ms);
  transition-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
}
[data-split] { display: inline-block; }
`;

/** Hiding without a transition — the first frame of playback. */
const REPLAY_ARM_CSS = `
[data-anim] { transition: none !important; }
[data-anim="fade"] { opacity: 0 !important; }
[data-anim="slide-up"] { opacity: 0 !important; transform: translateY(24px) !important; }
[data-anim="slide-left"] { opacity: 0 !important; transform: translateX(24px) !important; }
[data-anim="scale"] { opacity: 0 !important; transform: scale(0.96) !important; }
[data-anim="blur"] { opacity: 0 !important; filter: blur(8px) !important; }
`;

function canvasAnimationCss(replay: "off" | "arm" | "run"): string {
  if (replay === "arm") return `${REPLAY_TRANSITION_CSS}\n${REPLAY_ARM_CSS}`;
  if (replay === "run") return REPLAY_TRANSITION_CSS;
  return CANVAS_CSS;
}

/**
 * The canvas root. Renders the tokens into the iframe's own document as a
 * <style> — CSS variables do not cross the document boundary, so
 * rendering them on the host was not enough.
 */
function CanvasRoot({ children }: { children?: React.ReactNode }) {
  const tokens = useThemeTokens();
  const replay = useReplayState();
  const customCss = useCustomCss();
  const animCss = `${canvasAnimationCss(replay)}${customCss ? `\n${customCss}` : ""}`;
  // The empty page guidance sits INSIDE THE CANVAS. As a sibling element
  // inside the editor shell it stole its own height (60vh) from the toolbar
  // and the drawer: with an empty page, the lower half of the editor spilled
  // off the screen.
  const empty = usePuck((s) => (s.appState.data.content?.length ?? 0) === 0);
  // On a new page the shared menu and footer arrive by themselves: the page
  // did not count as "empty" and the user could not see what to do.
  const sharedOnly = usePuck((s) => {
    const content = s.appState.data.content ?? [];
    return content.length > 0 && content.every((n) => (SHARED_TYPES as readonly string[]).includes(n.type));
  });

  return (
    <div className="min-h-screen bg-[var(--c-bg)]">
      <style
        dangerouslySetInnerHTML={{
          __html: tokens ? `${tokensToCss(tokens)}\n${animCss}` : animCss,
        }}
      />
      {empty ? <EmptyState /> : null}
      {children}
      {sharedOnly ? <SharedOnlyBlocks /> : null}
    </div>
  );
}

/**
 * The drawer labels are short: the category heading already says
 * "Header"/"Hero", and repeating it in the name overflowed the row and cut
 * the name (in 7 of 15 blocks). The long description moved to the tooltip
 * — the information was not lost, it moved. The texts are in
 * lib/i18n.ts · BLOCK_DESCRIPTIONS.
 */

/** Puck's root zone — the insert action wants it. */
const ROOT_ZONE = "root:default-zone";

/**
 * CLICKING a block in the drawer adds it to the end of the page.
 *
 * By default Puck supports only dragging; a click did nothing and gave no
 * feedback either. A first user's first reflex is to click, so dragging
 * must not stay the only way.
 */
function ClickableDrawerItem({
  children,
  name,
}: {
  children: React.ReactNode;
  name: string;
}) {
  // Read the state only on click: no need to redraw all the drawer items on
  // every change.
  const getPuck = useGetPuck();
  const lang = useLang();
  // For a block whose thumbnail was not produced (`npm run thumbs` not run)
  // no image is requested at all: the list is read from public/thumbs/ at
  // build time (scripts/bundle.mjs). If loading still fails, the same
  // placeholder.
  const [hasThumbnail, setHasThumbnail] = useState(() => THUMBNAILS.includes(name));

  const add = () => {
    const { dispatch, appState } = getPuck();
    const content = appState.data.content;
    /*
      If the page ends with a footer, a new block goes in ABOVE it. It used to
      be added at the end: a block left under the footer could only be moved
      into place by dragging. The footer itself and the blocks that must come
      after it (the WhatsApp button) still go to the end.
    */
    let order = content.length;
    const lastFooter = content.map((n) => n.type).lastIndexOf("Footer");
    if (name !== "Footer" && name !== "WhatsApp" && lastFooter >= 0) {
      const afterFooter = content.slice(lastFooter + 1);
      if (afterFooter.every((n) => n.type === "WhatsApp")) order = lastFooter;
    }
    dispatch({
      type: "insert",
      componentType: name,
      destinationIndex: order,
      destinationZone: ROOT_ZONE,
    });
  };

  // It could only be added with the mouse; it can now be focused with the
  // keyboard and added with Enter or Space too.
  return (
    <div
      className="flex items-center gap-2"
      role="button"
      tabIndex={0}
      onClick={add}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        add();
      }}
      title={`${BLOCK_DESCRIPTIONS[name]?.[lang] ?? ""}\n\n${ui(lang, "drawerHint")}`.trim()}
    >
      {hasThumbnail ? (
        <img
          src={`/thumbs/${name}.webp`}
          alt=""
          width={64}
          height={40}
          loading="lazy"
          onError={() => setHasThumbnail(false)}
          className="h-10 w-16 shrink-0 rounded border border-[#e4e8ec] bg-white object-cover"
        />
      ) : (
        // An empty box of the same size: so blocks with and without an image stay aligned.
        <span
          aria-hidden="true"
          data-no-thumbnail=""
          className="flex h-10 w-16 shrink-0 items-center justify-center rounded border border-dashed border-[#d0d7de] bg-[#f6f8fa] text-[11px] font-semibold text-[#8b949e]"
        >
          {name.replace(/[^A-Z]/g, "").slice(0, 2) || name.slice(0, 2)}
        </span>
      )}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/**
 * The right panel: with no block selected Puck shows its own root fields.
 * Since we emptied the root fields (createPuckConfig · root.fields), there
 * is nothing to do there; instead of an empty panel we say where the
 * title is really edited.
 *
 * There used to be a field named "title" here: the typed value was thrown
 * away in the adapter (puckDataToSite never reads the root props), so the
 * user thought they had changed the page title and changed nothing.
 */
function NoSelection() {
  const lang = useLang();
  const [once, after] = ui(lang, "noSelectionHint", { panel: "\u0000" }).split("\u0000");
  return (
    <div className="p-4 text-[13px] leading-relaxed text-[#5c6672]">
      <p className="font-semibold text-[#181818]">{ui(lang, "noSelectionTitle")}</p>
      <p className="mt-2">{ui(lang, "noSelectionBody")}</p>
      <p className="mt-3 text-[12px] text-[#8b949e]">
        {once}
        <strong className="text-[#5c6672]">{ui(lang, "pageInfo")}</strong>
        {after}
      </p>
    </div>
  );
}

/**
 * The lock button above the selected block.
 *
 * While locked, Puck shows the fields read-only; the button is the only
 * way to unlock, so it sits at the very top of the settings panel.
 */
function LockButton() {
  const lang = useLang();
  const selectedItem = usePuck((s) => s.selectedItem);
  const refreshPermissions = usePuck((s) => s.refreshPermissions);
  useLockedIds(); // redraw when the lock changes
  const id = (selectedItem?.props as { id?: string } | undefined)?.id;
  if (!id) return null;
  const locked = isLocked(id);

  return (
    <button
      type="button"
      onClick={() => {
        toggleLock(id);
        // Puck caches permissions by DATA; a lock does not change the data, so we
        // ask it to recompute ourselves.
        refreshPermissions({ item: selectedItem ?? undefined }, true);
      }}
      className={`flex w-full items-center gap-2 border-b border-[#e4e8ec] px-4 py-2 text-left text-[12px] ${
        locked ? "bg-[#fdf3e7] text-[#7a4a12]" : "text-[#5c6672] hover:bg-[#f2f4f6]"
      }`}
    >
      <span aria-hidden="true">{locked ? "🔒" : "🔓"}</span>
      {ui(lang, locked ? "unlockBlock" : "lockBlock")}
    </button>
  );
}

export const puckOverrides: Partial<Overrides> = {
  drawerItem: ({ children, name }) => (
    <ClickableDrawerItem name={name}>{children}</ClickableDrawerItem>
  ),
  fields: ({ children, itemSelector }) =>
    itemSelector ? (
      <>
        <LockButton />
        {children}
      </>
    ) : (
      <NoSelection />
    ),
};

/**
 * Label translation — the config TREE is walked.
 *
 * Instead of filling every config file with translation keys, the labels
 * stay Turkish and are translated here. The table is in one place
 * (lib/i18n.ts · LABELS); a missing key does not pass silently.
 *
 * During the same walk, text fields get contentEditable: so the user can
 * type straight on the canvas. Except address/source fields — their values
 * don't show as text on the page.
 */
const NON_TEXT_PROPS = new Set([
  "href",
  "src",
  "mapEmbedUrl",
  "email",
  "phone",
  "url",
  "formAction",
  "icon",
  "logoHref",
  // Post text is parsed (lib/rich-text.ts); made editable on the canvas,
  // the block would get a React element instead of text.
  "body",
  // The block works on these as text: the number becomes a wa.me address,
  // the date and time the countdown's target, the field name and label a
  // form attribute. Given a React element, no button, counter or form came out.
  "number",
  "prefill",
  "fieldName",
  "emailLabel",
  "date",
  "time",
  // Empty before/after labels fall back to the site language's words; an
  // editable canvas element never counts as empty, so that fallback was lost.
  "beforeLabel",
  "afterLabel",
]);

/** Labels written the same in every language: time zone ("UTC+03:00"), numbers, abbreviations. */
const UNIVERSAL = /^(UTC[+-]\d{2}:\d{2}|[\d\s.,:%+\-–/]+)$/;
/** One warning per missing label: the config is rebuilt on every language change. */
const warned = new Set<string>();

function translate(label: string, lang: Lang): string {
  if (lang === "tr") return label;
  const mapped = LABELS[label];
  if (mapped === undefined) {
    // The time zone options printed 22 warnings on every config setup (616 in
    // one round): there is nothing in them to translate.
    if (UNIVERSAL.test(label)) return label;
    if (process.env.NODE_ENV !== "production" && !warned.has(label)) {
      warned.add(label);
      console.warn(`[i18n] no English translation: "${label}" (lib/i18n.ts · LABELS)`);
    }
    return label;
  }
  return mapped;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function translateField(key: string, field: any, lang: Lang, topLevel: boolean): any {
  if (!field || typeof field !== "object") return field;
  const clone: Record<string, unknown> = { ...field };

  if (typeof clone.label === "string") clone.label = translate(clone.label, lang);

  if (key === "href" && clone.type === "text") {
    // A field that suggests the page's anchors instead of free text.
    clone.type = "custom";
    clone.render = LinkField;
    delete clone.placeholder;
  } else if (
    topLevel &&
    (clone.type === "text" || clone.type === "textarea") &&
    !NON_TEXT_PROPS.has(key)
  ) {
    clone.contentEditable = true;
  }

  if (Array.isArray(clone.options)) {
    clone.options = clone.options.map((o: { label?: string; value: unknown }) =>
      typeof o?.label === "string" ? { ...o, label: translate(o.label, lang) } : o,
    );
  }
  /*
    The fallback name shown when an array item's summary is empty
    ("Question", "Person") is translated too; it stayed Turkish in the
    English interface. The fallback is found by calling with an item whose
    summary is empty: the text the user typed is not translated.
  */
  if (typeof clone.getItemSummary === "function") {
    const summary = clone.getItemSummary as (item: unknown, i?: number) => unknown;
    const backup = summary({}, 0);
    if (typeof backup === "string" && backup) {
      const translation = translate(backup, lang);
      clone.getItemSummary = (item: unknown, i?: number) => {
        const s = summary(item, i);
        return s === backup ? translation : s;
      };
    }
  }

  for (const inner of ["objectFields", "arrayFields"] as const) {
    const group = clone[inner] as Record<string, unknown> | undefined;
    if (group) {
      clone[inner] = Object.fromEntries(
        Object.entries(group).map(([k, v]) => [k, translateField(k, v, lang, false)]),
      );
    }
  }
  return clone;
}

/**
 * The wrapper for the Appearance setting — the same as lib/render.tsx:
 * with no setting the block is not wrapped. So the canvas and the
 * downloaded site see the same DOM.
 */
function AppearanceWrapper({ appearance, children }: { appearance: unknown; children: React.ReactNode }) {
  const g = appearanceAttributes(appearance as Parameters<typeof appearanceAttributes>[0]);
  return g ? <div {...g}>{children}</div> : <>{children}</>;
}

/** Blocks without the Appearance group: the button stuck to the corner. */
const NO_APPEARANCE = new Set(["WhatsApp"]);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function translateBlockConfig(cfg: any, lang: Lang, siteLang: string, name: string): any {
  const label = typeof cfg.label === "string" ? translate(cfg.label, lang) : cfg.label;
  const hasScript = hasClientScript(name);
  // The block's drawing is a separate component: so its error is thrown INSIDE the boundary.
  const Render = (props: Record<string, unknown>) => cfg.render(props);
  const isTurkish = siteLang.toLowerCase().startsWith("tr") ? DEFAULTS_TR[name] : undefined;
  const result = {
    ...cfg,
    /**
     * The canvas is a renderer too: lib/render.tsx passes the site language to
     * the blocks, here Puck passes it. If neither did, the blocks' fixed texts
     * would fall back to the default (English) and the canvas would look
     * different from the output. `lang` comes AFTER the spread — so the block
     * data does not override the site's language.
     */
    render: (props: Record<string, unknown>) => (
      <BlockBoundary name={String(label ?? "")} lang={lang}>
        {/* Blocks with scripts don't render their scripts on the canvas: a script
            drawn on the client does not run, React only gave a warning. */}
        <AppearanceWrapper appearance={props.appearance}>
          <Render {...props} lang={siteLang} {...(hasScript ? { clientRender: true } : {})} />
        </AppearanceWrapper>
      </BlockBoundary>
    ),
    /**
     * A locked block cannot be dragged, deleted or duplicated, and its fields
     * become read-only. The state comes from lib/lock-store — Puck calls this
     * function from inside the config, so it cannot reach React state.
     */
    resolvePermissions: (data: { props?: { id?: string } }) =>
      data?.props?.id && isLocked(data.props.id)
        ? { drag: false, delete: false, duplicate: false, edit: false }
        : {},
    label,
    fields: {
      ...Object.fromEntries(
        Object.entries(cfg.fields ?? {}).map(([k, v]) => [k, translateField(k, v, lang, true)]),
      ),
      ...(NO_APPEARANCE.has(name) ? {} : { appearance: { type: "custom", label: translate("Görünüm", lang), render: AppearanceField } }),
    },
  };
  /*
    The defaults are recomputed on every read (a getter): the countdown's
    date is based on the day the block is ADDED. On a Turkish site the texts
    come from puck/defaults-tr.ts.
  */
  if (cfg.defaultProps !== undefined || isTurkish) {
    Object.defineProperty(result, "defaultProps", {
      enumerable: true,
      configurable: true,
      get: () => mergeDefaults(cfg.defaultProps ?? {}, isTurkish),
    });
  }
  return result;
}

/**
 * Combines all block definitions. Takes no tokens: the theme is read live
 * from lib/theme-store. It DOES take the language, because the labels are
 * embedded in the config tree — the config must be rebuilt when the
 * language changes.
 *
 * siteLang is a SEPARATE axis: a Turkish site can be built while the
 * interface is English. The blocks' fixed texts (lib/block-text.ts) follow
 * the site's language, not the interface's.
 *
 * This file (and the whole puck/ folder) is NOT IMPORTED from outside
 * app/edit and DOES NOT GO INTO THE ZIP.
 */
export function createPuckConfig(
  lang: Lang = "en",
  siteLang = "en",
  custom: { compiled: CompiledBlock[]; failed: string[]; suspended?: string[] } = { compiled: [], failed: [] },
  /** Block types on the site that this editor does not have. */
  foreign: string[] = [],
): Config {
  const raw = {
    Announcement: announcementConfig,
    HeaderMinimal: headerMinimalConfig,
    HeaderCentered: headerCenteredConfig,
    HeaderSplit: headerSplitConfig,
    LanguageSwitch: languageSwitchConfig,
    HeroSplit: heroSplitConfig,
    HeroFull: heroFullConfig,
    HeroText: heroTextConfig,
    About: aboutConfig,
    Services: servicesConfig,
    Features: featuresConfig,
    Steps: stepsConfig,
    Gallery: galleryConfig,
    Video: videoConfig,
    Stats: statsConfig,
    LogoStrip: logoStripConfig,
    Team: teamConfig,
    Pricing: pricingConfig,
    Comparison: comparisonConfig,
    PriceList: priceListConfig,
    Testimonials: testimonialsConfig,
    FAQ: faqConfig,
    Columns: columnsConfig,
    Heading: headingConfig,
    Paragraph: paragraphConfig,
    Picture: pictureConfig,
    Button: buttonConfig,
    Carousel: carouselConfig,
    BeforeAfter: beforeAfterConfig,
    Countdown: countdownConfig,
    BlogList: blogListConfig,
    CollectionList: collectionListConfig,
    PostHeader: postHeaderConfig,
    Article: articleConfig,
    CTA: ctaConfig,
    Booking: bookingConfig,
    Newsletter: newsletterConfig,
    Contact: contactConfig,
    Location: locationConfig,
    WhatsApp: whatsappConfig,
    Footer: footerConfig,
  };

  const k = (id: keyof typeof CATEGORY) => CATEGORY[id][lang];

  return {
    components: {
      ...Object.fromEntries(
        Object.entries(raw).map(([name, cfg]) => [name, translateBlockConfig(cfg, lang, siteLang, name)]),
      ),
      ...Object.fromEntries(custom.compiled.map((b) => [b.name, customBlockConfig(b, lang, siteLang)])),
      ...Object.fromEntries(custom.failed.map((name) => [name, brokenBlockConfig(name, lang)])),
      ...Object.fromEntries((custom.suspended ?? []).map((name) => [name, brokenBlockConfig(name, lang, "customSuspendedCanvas")])),
      ...Object.fromEntries(foreign.map((name) => [name, brokenBlockConfig(name, lang, "foreignCanvas")])),
    } as Config["components"],
    categories: {
      header: {
        title: k("header"),
        components: ["Announcement", "HeaderMinimal", "HeaderCentered", "HeaderSplit", "LanguageSwitch"],
      },
      hero: { title: k("hero"), components: ["HeroSplit", "HeroFull", "HeroText"] },
      content: {
        title: k("content"),
        components: [
          "About",
          "Services",
          "Features",
          "Steps",
          "Gallery",
          "Carousel",
          "BeforeAfter",
          "Video",
          "Stats",
          "LogoStrip",
          "Team",
          "Pricing",
          "Comparison",
          "PriceList",
          "Testimonials",
          "FAQ",
          "Countdown",
          "CTA",
        ],
      },
      layout: { title: k("layout"), components: ["Columns", "Heading", "Paragraph", "Picture", "Button"] },
      blog: { title: k("blog"), components: ["BlogList", "PostHeader", "Article", "CollectionList"] },
      contact: { title: k("contact"), components: ["Contact", "Location", "Booking", "Newsletter", "WhatsApp"] },
      footer: { title: k("footer"), components: ["Footer"] },
      // Custom blocks that failed to compile are NOT in the drawer (they cannot
      // be added); the ones on the page stay in place with brokenBlockConfig.
      custom: {
        title: k("custom"),
        components: custom.compiled.map((b) => b.name),
        visible: custom.compiled.length > 0,
      },
      other: { visible: false },
    },
    // NO root fields: the page title lives in Site.meta and is edited from
    // the "Page info" panel.
    root: { render: CanvasRoot, fields: {} },
  };
}

/**
 * Custom blocks — React components the user writes (lib/custom-block.ts
 * compiles them). Their labels are the user's own text and are not
 * translated.
 *
 * Kiln's two field types turn into real fields here: "image" is the image
 * box (value { src, alt }), "link" is the link field (value an address
 * string). Per rule 4 every block has an animation field; props used with
 * resp(prop, "prefix") but not written as fields get a spacing field.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function customField(key: string, field: any): any {
  const label = typeof field.label === "string" && field.label ? field.label : key;
  if (field.type === "image") return { type: "custom", label, render: ImageField };
  if (field.type === "link") return { type: "custom", label, render: LinkField };
  const clone = { ...field, label };
  if (field.type === "array") clone.arrayFields = customFields(field.arrayFields);
  if (field.type === "object") clone.objectFields = customFields(field.objectFields);
  return clone;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function customFields(fields: Record<string, any>): Record<string, any> {
  return Object.fromEntries(Object.entries(fields ?? {}).map(([k, v]) => [k, customField(k, v)]));
}

function customBlockConfig(b: CompiledBlock, lang: Lang, siteLang: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fields: Record<string, any> = customFields(b.fields);
  for (const [prop] of customRespUsage(b.sourceText).usage) {
    fields[prop] ??= { type: "custom", label: translate("İç boşluk", lang), render: ResponsiveNumberField };
  }
  fields.animation ??= { type: "custom", label: translate("Animasyon", lang), render: AnimationField };
  fields.appearance ??= { type: "custom", label: translate("Görünüm", lang), render: AppearanceField };
  const Component = b.Component;
  return {
    label: b.label,
    fields,
    defaultProps: { animation: DEFAULT_ANIMATION, ...b.defaultProps },
    render: (props: Record<string, unknown>) => (
      <BlockBoundary name={b.name} lang={lang}>
        <AppearanceWrapper appearance={props.appearance}>
          <Component {...props} lang={siteLang} />
        </AppearanceWrapper>
      </BlockBoundary>
    ),
    resolvePermissions: (data: { props?: { id?: string } }) =>
      data?.props?.id && isLocked(data.props.id)
        ? { drag: false, delete: false, duplicate: false, edit: false }
        : {},
  };
}

/**
 * A block that cannot be drawn: a custom block that failed to compile or is
 * held back on a safe start, or a type this editor does not have. The type
 * stays registered in Puck so its data on the page is not deleted; on the
 * canvas a labelled box explains itself in its place.
 */
function brokenBlockConfig(
  name: string,
  lang: Lang,
  messageKey: "customBrokenCanvas" | "customSuspendedCanvas" | "foreignCanvas" = "customBrokenCanvas",
) {
  return {
    label: name,
    fields: {},
    render: () => (
      <div className="border-2 border-dashed border-[#d97706] bg-[#fdf3e7] p-4 text-[13px] text-[#7a4a12]">
        {ui(lang, messageKey, { name })}
      </div>
    ),
  };
}
