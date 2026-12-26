import { type MutableRefObject, useCallback, useEffect, useState } from "react";
import type { ProjectType } from "@/lib/export";
import { type Lang, type UIKey, ui } from "@/lib/i18n";
import { SiteSchema, issueLine } from "@/lib/schema";
import { unresolvedImageCount } from "@/lib/storage";
import type { Site } from "@/lib/types";
import { type SetNotice, fileName, errorMessage } from "../edit-utils";

const EXPORT_ERROR_CODES = ["theme", "slugs", "imagesMissing", "custom", "noBlocks", "emptyPages", "missingAlt"] as const;

/**
 * The export throws English messages for scripts; the ones a user can run
 * into carry a code, and the notice shows that code's sentence in the
 * editor's language with the items it is about.
 */
export function exportErrorDetail(lang: Lang, err: unknown): string {
  const { code, items } = (err ?? {}) as { code?: unknown; items?: unknown };
  if (typeof code !== "string" || !(EXPORT_ERROR_CODES as readonly string[]).includes(code)) {
    return errorMessage(err);
  }
  const lines = Array.isArray(items) ? items.filter((x): x is string => typeof x === "string") : [];
  return [ui(lang, `export_${code}` as UIKey), lines.slice(0, 6).join(" · ")].filter(Boolean).join(" ");
}

/** The chosen project type is remembered in the browser; it is not part of the site data. */
const TYPE_KEY = "kiln:proje-turu";

/** The download address stays valid this long (for slow browsers). */
const DOWNLOAD_URL_TTL_MS = 40_000;

/** Downloads: the site JSON and the project zip (Next.js or Astro). */
export function useDownloads(
  siteRef: MutableRefObject<Site | null>,
  lang: Lang,
  setNotice: SetNotice,
) {
  const [busy, setBusy] = useState(false);
  const [projectType, setProjectTypeState] = useState<ProjectType>("next");

  // localStorage exists only on the client; it is read after the first render.
  useEffect(() => {
    try {
      if (localStorage.getItem(TYPE_KEY) === "astro") setProjectTypeState("astro");
    } catch {
      // If storage is unavailable, the default (Next.js) stays.
    }
  }, []);

  const setProjectType = useCallback((kind: ProjectType) => {
    setProjectTypeState(kind);
    try {
      localStorage.setItem(TYPE_KEY, kind);
    } catch {
      // Even if it is not remembered, this download uses the chosen type.
    }
  }, []);

  /*
    The link is added to the document and the address is not revoked right
    away.

    revokeObjectURL used to be called right after click() and the <a> was
    never added to the document: in Safari and some Firefox versions the
    address became invalid before the download started, and nothing
    downloaded.
    */
  const download = useCallback((blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_URL_TTL_MS);
  }, []);

  const downloadJson = useCallback(() => {
    const current = siteRef.current;
    if (!current) return;
    // The JSON still downloads (as a backup); but images that could not be
    // loaded stay in the file only as references and will not show when it is
    // opened in another browser.
    const missing = unresolvedImageCount(current);
    if (missing) {
      setNotice({
        kind: "error",
        title: ui(lang, "imagesMissingTitle", { count: missing }),
        detail: ui(lang, "jsonMissingImages"),
      });
    }
    download(
      new Blob([JSON.stringify(current, null, 2)], {
        type: "application/json",
      }),
      fileName(current.meta.title),
    );
  }, [download, lang, setNotice, siteRef]);

  /**
   * The site as it will be exported, or null after a notice that says why
   * not. The zip and the send to GitHub both go through here.
   */
  const exportableSite = useCallback((): Site | null => {
    const current = siteRef.current;
    if (!current) return null;

    // An image that does not come back from browser storage must not go into
    // the export as a broken path: say so first, in the user's language.
    const missing = unresolvedImageCount(current);
    if (missing) {
      setNotice({
        kind: "error",
        title: ui(lang, "imagesMissingTitle", { count: missing }),
        detail: ui(lang, "imagesMissingBody"),
      });
      return null;
    }

    /*
      A site that does not pass the schema is not exported: the project
      would not build or could not be loaded back into the editor. A site
      that passes is exported with the SCHEMA's output (a long title
      trimmed, missing defaults filled in).
      */
    const validated = SiteSchema.safeParse(current);
    if (!validated.success) {
      setNotice({
        kind: "error",
        title: ui(lang, "exportInvalid"),
        detail: validated.error.issues
          .slice(0, 4)
          .map(issueLine)
          .join(" · "),
      });
      return null;
    }
    return validated.data as Site;
  }, [lang, setNotice, siteRef]);

  /**
   * Blocks the project carries without showing them on the site (unknown
   * types, custom blocks that did not compile): said after a download or a
   * send to GitHub, since both ship the same files.
   */
  const warnSetAside = useCallback(
    async (site: Site) => {
      const { setAsideIn } = await import("@/lib/export");
      const { unknown, custom } = setAsideIn(site);
      if (!unknown.length && !custom.length) return;
      setNotice({
        kind: "warn",
        title: ui(lang, "exportSetAsideTitle"),
        detail: [
          unknown.length ? ui(lang, "exportUnknown", { types: unknown.join(", ") }) : null,
          custom.length ? ui(lang, "exportCustomAside", { names: custom.join(", ") }) : null,
        ]
          .filter(Boolean)
          .join(" · "),
      });
    },
    [lang, setNotice],
  );

  /** If `kind` is given, downloads in that kind and remembers the choice (picked directly from the menu). */
  const downloadProject = useCallback(async (kind?: ProjectType) => {
    const current = siteRef.current;
    const targetKind = kind ?? projectType;
    if (kind && kind !== projectType) setProjectType(kind);
    if (!current) return;
    const site = exportableSite();
    if (!site) return;

    setBusy(true);
    try {
      // The export code (block sources, templates, zip) is hundreds of KB; it
      // loads on the first download, not when the editor opens. If it fails to
      // load, the error notice below is shown.
      const { exportFileName, exportSite } = await import("@/lib/export");
      download(await exportSite(site, targetKind), exportFileName(current, targetKind));
      await warnSetAside(site);
    } catch (err) {
      setNotice({
        kind: "error",
        title: ui(lang, "exportError"),
        detail: exportErrorDetail(lang, err),
      });
    } finally {
      setBusy(false);
    }
  }, [download, exportableSite, lang, projectType, setNotice, setProjectType, siteRef, warnSetAside]);

  return { busy, download, downloadJson, downloadProject, exportableSite, projectType, setProjectType, warnSetAside };
}
