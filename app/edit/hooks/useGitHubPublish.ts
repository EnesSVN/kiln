import { type MutableRefObject, useCallback, useRef, useState } from "react";
import type { ProjectType } from "@/lib/export";
import { GitHubError, type GitHubErrorCode, type PublishResult, type PublishStep, publishToGitHub } from "@/lib/github";
import { type Lang, type UIKey, ui } from "@/lib/i18n";
import type { Site } from "@/lib/types";
import type { SetNotice } from "../edit-utils";
import { exportErrorDetail } from "./useDownloads";

/**
 * A send to GitHub, kept by the editor page and not by the panel.
 *
 * The panel used to hold it: closing the panel during a send dropped the
 * result, and reopening it allowed a second send while the first one was
 * still running. A send is also bound to the site it started for: its
 * confirmation and result belong to that site, and switching sites with
 * the panel open could otherwise send one site into the repository typed
 * for another.
 */

/** The repository a site was last sent to, per site, in this browser. */
export const repoKey = (siteId: string) => `kiln:github-repo:${siteId}`;
export const TOKEN_KEY = "kiln:github-token";

export type Remembered = { owner: string; repo: string; private: boolean };

export function readRemembered(siteId: string): Remembered | null {
  try {
    const v = JSON.parse(localStorage.getItem(repoKey(siteId)) ?? "null");
    return v && typeof v.owner === "string" && typeof v.repo === "string"
      ? { owner: v.owner, repo: v.repo, private: v.private !== false }
      : null;
  } catch {
    return null;
  }
}

/** Everything a send needs, fixed when the user presses the button. */
export type SendRequest = {
  siteId: string;
  token: string;
  repo: string;
  private: boolean;
  target: ProjectType;
  /** The user agreed to replace the files of a repository that is already there. */
  overwrite: boolean;
};

export type GitHubJob =
  | { kind: "running"; siteId: string; repo: string; step: PublishStep }
  | { kind: "confirm"; siteId: string; request: SendRequest; existingPrivate: boolean }
  | { kind: "done"; siteId: string; result: PublishResult }
  | { kind: "error"; siteId: string; repo: string; code: GitHubErrorCode | "export"; detail?: string };

/**
 * The commit lands in the user's (or their client's) repository; like the
 * project's files, it does not name the studio.
 */
export function commitMessage(target: ProjectType): string {
  return `Update the site (${target === "astro" ? "Astro" : "Next.js"})`;
}

export function useGitHubPublish({
  lang,
  prepare,
  onSent,
  setNotice,
  panelOpen,
}: {
  lang: Lang;
  /** The site as it will be exported, or null after the editor's own notice. */
  prepare: () => Site | null;
  /** Called with the site after a send, as after a download. */
  onSent: (site: Site) => void;
  setNotice: SetNotice;
  /** Is the GitHub panel open: a send that ends while it is closed says so in a notice. */
  panelOpen: MutableRefObject<boolean>;
}) {
  const [job, setJob] = useState<GitHubJob | null>(null);
  const running = useRef(false);

  const send = useCallback(
    async (request: SendRequest) => {
      if (running.current) return;
      const site = prepare();
      if (!site) return;
      // The site open now is not the one the request was made for.
      if (site.id !== request.siteId) return;
      running.current = true;
      const { siteId, repo } = request;
      setJob({ kind: "running", siteId, repo, step: { step: "checking" } });
      try {
        // The export code loads on the first send, as it does for the zip.
        const { exportFiles } = await import("@/lib/export");
        let project: ReturnType<typeof exportFiles>;
        try {
          project = exportFiles(site, request.target);
        } catch (err) {
          setJob({ kind: "error", siteId, repo, code: "export", detail: exportErrorDetail(lang, err) });
          return;
        }
        const remembered = readRemembered(siteId);
        const result = await publishToGitHub({
          token: request.token,
          repo,
          private: request.private,
          files: project.files,
          assets: project.assets,
          message: commitMessage(request.target),
          description: site.meta.description,
          overwrite: request.overwrite,
          knownOwner: remembered?.repo === repo ? remembered.owner : undefined,
          onProgress: (step) => setJob({ kind: "running", siteId, repo, step }),
        });
        try {
          localStorage.setItem(
            repoKey(siteId),
            JSON.stringify({ owner: result.owner, repo: result.repo, private: result.private }),
          );
        } catch {
          // Next time it asks before updating the same repository; nothing else changes.
        }
        setJob({ kind: "done", siteId, result });
        onSent(site);
        if (!panelOpen.current) {
          setNotice({
            kind: "info",
            title: ui(lang, result.created ? "githubDoneCreated" : "githubDoneUpdated"),
            detail: `${result.owner}/${result.repo}`,
          });
        }
      } catch (err) {
        if (err instanceof GitHubError && err.code === "exists") {
          setJob({ kind: "confirm", siteId, request, existingPrivate: err.existingPrivate === true });
        } else {
          const code = err instanceof GitHubError ? err.code : "unknown";
          setJob({ kind: "error", siteId, repo, code });
          if (!panelOpen.current) {
            setNotice({ kind: "error", title: ui(lang, "githubTitle"), detail: ui(lang, `github_${code}` as UIKey, { repo }) });
          }
        }
      } finally {
        running.current = false;
      }
    },
    [lang, onSent, panelOpen, prepare, setNotice],
  );

  /** Clears what the panel shows for that site (a cancelled confirmation, an old error). */
  const dismiss = useCallback((siteId: string) => {
    setJob((j) => (j && j.siteId === siteId && j.kind !== "running" ? null : j));
  }, []);

  return { job, send, dismiss, busy: job?.kind === "running" };
}
