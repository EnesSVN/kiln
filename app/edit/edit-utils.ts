import type { Viewports } from "@puckeditor/core";
import workshopJson from "@/data/demos/atolye.json";
import gardenJson from "@/data/demos/bahce.json";
import kepenkJson from "@/data/demos/kepenk.json";
import mimarlikJson from "@/data/demos/mimarlik.json";
import { type Lang, ui } from "@/lib/i18n";
import { PRESETS } from "@/lib/presets";
import type { Site } from "@/lib/types";
import type { NoticeKind } from "./Notice";
import { newId } from "@/lib/id";
import { truncateSlug } from "@/lib/pages-core.mjs";

/**
 * Shared pieces of the editor page. The page and its hooks (hooks/) use
 * them; no behaviour, only constants and pure helpers.
 */

export const SAVE_DEBOUNCE_MS = 500;

/** The strip in the top bar — instead of alert(): the error stays visible and copyable. */
export type NoticeState = {
  kind: NoticeKind;
  title: string;
  detail?: string;
  action?: { label: string; onClick: () => void };
  /** Secondary actions that come after `action` (e.g. download next to "Repair and open"). */
  actions?: { label: string; onClick: () => void }[];
  /**
   * Stays until the user closes it or a newer ERROR comes; an info message
   * does not replace it. There was a single notice slot: the "Not saved"
   * strip was wiped by a "Loaded" that came right after it.
   */
  persistent?: boolean;
} | null;

/** A value, or an updater that looks at the previous strip (only to remove its own strip). */
export type SetNotice = (n: NoticeState | ((prev: NoticeState) => NoticeState)) => void;

/**
 * The rule for writing to the notice slot: a persistent error strip is not
 * overwritten by an info message; closing (null) and a new error always
 * go through.
 */
export function pickNotice(prev: NoticeState, updated: NoticeState): NoticeState {
  if (updated?.kind === "info" && prev?.kind === "error" && prev.persistent) return prev;
  return updated;
}

export const VIEWPORTS: Viewports = [
  { width: 375, height: "auto", label: "375", icon: "Smartphone" },
  { width: 768, height: "auto", label: "768", icon: "Tablet" },
  { width: 1280, height: "auto", label: "1280", icon: "Monitor" },
];

/**
 * By default Puck picks the FIRST viewport in the list; the list is sorted
 * from small to large, so the editor opened on mobile. We pin the start to
 * desktop so the order stays intact.
 */
export const INITIAL_UI = {
  viewports: {
    current: { width: 1280, height: "auto" as const },
    controlsVisible: true,
    options: VIEWPORTS,
  },
};

/**
 * The canvas width when the editor opens. On a phone a 1280 canvas shrank
 * to 28% of the screen and was unreadable: on a narrow screen the canvas
 * opens at phone width too.
 */
export function initialLayout(screenWidth: number) {
  if (screenWidth >= 768) return INITIAL_UI;
  return {
    ...INITIAL_UI,
    viewports: { ...INITIAL_UI.viewports, current: { width: 375, height: "auto" as const } },
  };
}

export const buttonClass =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#e4e4e7] bg-white px-3 py-1.5 text-[13px] font-medium text-[#18181b] transition-colors hover:border-[#d4d4d8] hover:bg-[#fafafa] disabled:opacity-50";

export const primaryButtonClass =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#18181b] bg-[#18181b] px-3 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-[#27272a] disabled:opacity-50";

/**
 * Makes a zod error readable.
 * The raw `error.message` is a JSON dump — not something to show the user.
 */
export function errorMessage(err: unknown): string {
  const issues = (
    err as { issues?: { path: (string | number)[]; message: string }[] }
  ).issues;
  if (Array.isArray(issues)) {
    return issues
      .slice(0, 4)
      .map((i) => `${i.path.join(".") || "(kök)"}: ${i.message}`)
      .join(" · ");
  }
  return err instanceof Error ? err.message : String(err);
}

/** The JSON file's name; the same rule as the zip (lib/pages-core.mjs). */
export function fileName(title: string): string {
  return `${truncateSlug(title, 60) || "site"}.json`;
}

/**
 * The demos are in the client bundle: the editor is not a server
 * component and lib/demos.ts uses node:fs. They go only into the studio,
 * not into the downloaded repo.
 */
export const DEMOS: Record<string, unknown> = {
  kepenk: kepenkJson,
  atolye: workshopJson,
  bahce: gardenJson,
  mimarlik: mimarlikJson,
};

/**
 * The site opened when storage is empty — EMPTY, not a demo.
 *
 * It used to open the kepenk demo: the first screen a new user saw was the
 * finished Turkish site of a shutter maker in Istanbul. Taking it for
 * their own site they wrote over it, while the "Sites" menu said
 * "0 records". Demos now load from the buttons on the empty canvas.
 */
export function emptySite(lang: Lang): Site {
  return {
    id: newId(),
    version: 2,
    meta: { title: ui(lang, "siteNewTitle"), description: "", lang },
    tokens: PRESETS[0].tokens,
    pages: [{ slug: "", title: ui(lang, "pageHome"), nodes: [] }],
  };
}
