import { useEffect, useMemo, useState } from "react";
import { formTarget } from "@/blocks/Contact/Contact";
import { countdownTarget } from "@/blocks/Countdown/Countdown";
import { whatsappUrl } from "@/blocks/WhatsApp/WhatsApp";
import { pagePath } from "@/lib/pages";
import type { Site } from "@/lib/types";

/** Why a block is flagged as incomplete; the page turns it into text in the right language. */
export type IncompleteReason = "newsletter" | "whatsapp" | "countdown";

/**
 * Canvas warnings: more than one h1, dead links, contact forms with
 * nowhere to send, and blocks with missing settings. The pattern is the
 * same for all — we don't block, we tell.
 */
export function useCanvasWarnings(
  site: Site | null,
  activeSlug: string,
  /**
   * Whether the link is the block's untouched default. If so it is not
   * counted as dead: a newly added header points to "#iletisim" but the page
   * has no Contact block yet. Before the user had changed anything, a
   * "3 links go nowhere" warning appeared, and the first impression was
   * "I broke something". Checking starts once the user changes the link.
   */
  isDefaultLink?: (type: string, label: string, href: string) => boolean,
) {
  // More than one h1 hurts SEO; we don't block it, we warn (Kk4).
  const [h1Count, setH1Count] = useState(1);
  /*
    Dismissing remembers the warning's content AT THE MOMENT IT WAS DISMISSED:
    the same warning stays hidden, and comes back when it changes (a new h1,
    a new dead link). Before, the h1 warning came back on the next count
    (1-2 s); the dead-link and form warnings never showed again for the
    session once dismissed, so new problems stayed silent too.
    */
  const [dismissedH1, setDismissedH1] = useState(0);
  const [dismissedDead, setDismissedDead] = useState<string | null>(null);
  const [dismissedForm, setDismissedForm] = useState<string | null>(null);
  const [dismissedIncomplete, setDismissedIncomplete] = useState<string | null>(null);

  // Track the number of h1s on the canvas. We count from the DOM instead of
  // deriving it from the data, so a new block that renders an h1 later
  // needs no list update.
  useEffect(() => {
    const say = () => {
      const doc = document.querySelector("iframe")?.contentDocument;
      if (doc) setH1Count(doc.querySelectorAll("h1").length);
    };
    const t = setInterval(say, 1200);
    return () => clearInterval(t);
  }, []);

  // Once the problem is fixed, the dismissal is forgotten: if it comes back, the warning shows.
  useEffect(() => {
    if (h1Count <= 1) setDismissedH1(0);
  }, [h1Count]);

  /**
   * Dead links.
   *
   * There are two kinds: one with an empty address (the block no longer
   * renders it, but the user sees the label in the drawer and thinks it
   * works) and one pointing at an anchor with no match on the page
   * ("#hizmetler" was typed, there is no section with that id). The second
   * is silent: the link is rendered, and clicking it does nothing.
   *
   * On a multi-page site "/hakkimizda" and "/surec#sss" are checked too:
   * does the page exist, and if so is that section on it. Only the open
   * page's blocks are shown, so the user sees the place they can fix.
   */
  const deadLinks = useMemo(() => {
    if (!site) return [];
    const page = site.pages.find((p) => p.slug === activeSlug);
    if (!page) return [];
    /** Each page's section ids, by path ("/", "/hakkimizda"). */
    const pageAnchors = new Map(
      site.pages.map((p) => [
        pagePath(p.slug),
        new Set(
          p.nodes.flatMap((n) => {
            const a = (n.props as { anchorId?: unknown }).anchorId;
            return [`kiln-header-${n.id}`, ...(typeof a === "string" && a ? [a] : [])];
          }),
        ),
      ]),
    );
    const anchors = pageAnchors.get(pagePath(activeSlug)) ?? new Set<string>();
    /**
     * Labelled links (menu, button) and unlabelled addresses (service card,
     * logo). For unlabelled ones an empty address means "no link", not a
     * warning; only an address with no match counts. In the warning their
     * names come from the card's title or the image's alt text.
     */
    const links: { label: string; href: string; labeled: boolean; type: string }[] = [];
    const walk = (v: unknown, block: string) => {
      if (Array.isArray(v)) return v.forEach((d) => walk(d, block));
      if (!v || typeof v !== "object") return;
      const o = v as Record<string, unknown>;
      if (typeof o.href === "string") {
        const labeled = typeof o.label === "string";
        const image = o.image as { alt?: unknown } | undefined;
        const name = [o.label, o.title, o.name, image?.alt].find(
          (a): a is string => typeof a === "string" && a.trim() !== "",
        );
        links.push({ label: labeled ? (o.label as string) : (name ?? block), href: o.href, labeled, type: block });
      }
      Object.values(o).forEach((d) => walk(d, block));
    };
    for (const n of page.nodes) walk(n.props, n.type);
    /** "/surec#sss" → does the page exist, is the section on it. Files (/belge.pdf) are not counted. */
    const isDeadPageLink = (href: string) => {
      if (!href.startsWith("/") || href.startsWith("//")) return false;
      const [rawPath, anchor] = href.split("#");
      const path = rawPath.split("?")[0].replace(/(.)\/$/, "$1");
      const target = pageAnchors.get(path);
      if (!target) return !/\.[a-z0-9]{2,5}$/i.test(path);
      return Boolean(anchor) && !target.has(anchor);
    };
    const isUnresolved = (href: string) =>
      (href.startsWith("#") && !anchors.has(href.slice(1))) || isDeadPageLink(href);
    return links
      .filter((l) => !isDefaultLink?.(l.type, l.label, l.href))
      .filter((l) =>
        l.labeled
          ? l.label.trim() && (!l.href.trim() || isUnresolved(l.href))
          : l.href.trim() && isUnresolved(l.href),
      )
      .map(({ label, href }) => ({ label, href }));
  }, [site, activeSlug, isDefaultLink]);

  /**
   * Contact forms with nowhere to send. Such a block does not render the
   * form at all; the user learns here why the form disappeared. Labelled by
   * the section title, or the block id if there is none.
   */
  const emptyForms = useMemo(() => {
    const page = site?.pages.find((p) => p.slug === activeSlug);
    if (!page) return [];
    return page.nodes
      .filter((n) => n.type === "Contact" && !formTarget(n.props as Parameters<typeof formTarget>[0]))
      .map((n) => {
        const title = (n.props as { title?: unknown }).title;
        return typeof title === "string" && title.trim() ? title.trim() : n.id;
      });
  }, [site, activeSlug]);

  /**
   * Blocks part of which does not show on the site because a setting is
   * missing: a newsletter signup without a form address (the form is not
   * rendered), a WhatsApp number without a country code (the button is not
   * rendered), a countdown date not on the calendar (the counter is not
   * rendered). The blocks decide with the same functions, so the warning and
   * the result on the site cannot drift apart. The page writes the reason in
   * the right language.
   */
  const incompleteBlocks = useMemo(() => {
    const page = site?.pages.find((p) => p.slug === activeSlug);
    if (!page) return [];
    const result: { name: string; reason: IncompleteReason }[] = [];
    for (const n of page.nodes) {
      const p = n.props as Record<string, unknown>;
      const str = (v: unknown) => (typeof v === "string" ? v : "");
      let reason: IncompleteReason | null = null;
      if (n.type === "Newsletter" && !str(p.formAction).trim()) reason = "newsletter";
      else if (n.type === "WhatsApp" && !whatsappUrl(str(p.number), str(p.prefill))) reason = "whatsapp";
      else if (n.type === "Countdown" && countdownTarget(str(p.date), str(p.time), str(p.offset)) === null)
        reason = "countdown";
      if (!reason) continue;
      const title = str(p.title).trim();
      result.push({ name: title || n.id, reason });
    }
    return result;
  }, [site, activeSlug]);

  const deadLinksKey = JSON.stringify(deadLinks);
  const incompleteSignature = JSON.stringify(incompleteBlocks);
  const formSignature = JSON.stringify(emptyForms);
  // If there are more h1s than when it was dismissed, the warning shows again.
  const h1Dismissed = h1Count <= dismissedH1;

  return {
    h1Count: h1Dismissed ? 1 : h1Count,
    dismissH1: () => setDismissedH1(h1Count),
    deadLinks: dismissedDead === deadLinksKey ? [] : deadLinks,
    dismissDead: () => setDismissedDead(deadLinksKey),
    emptyForms: dismissedForm === formSignature ? [] : emptyForms,
    dismissForm: () => setDismissedForm(formSignature),
    incompleteBlocks: dismissedIncomplete === incompleteSignature ? [] : incompleteBlocks,
    dismissIncomplete: () => setDismissedIncomplete(incompleteSignature),
  };
}
