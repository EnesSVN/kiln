import { useEffect, useRef, useState } from "react";
import type { ProjectType } from "@/lib/export";
import {
  GitHubError,
  NETLIFY_NEW_URL,
  NEW_TOKEN_URL,
  type PublishResult,
  type PublishStep,
  VERCEL_NEW_URL,
  publishToGitHub,
  repoName,
  validRepoName,
} from "@/lib/github";
import { type Lang, type UIKey, ui } from "@/lib/i18n";
import type { Site } from "@/lib/types";
import { buttonClass, primaryButtonClass } from "./edit-utils";
import { exportErrorDetail } from "./hooks/useDownloads";
import { ExternalIcon, UploadIcon } from "./icons";

/**
 * "Send to GitHub" panel: puts the exported project into a repository in
 * the user's own GitHub account, then points to Vercel or Netlify to put it
 * online. The work is in lib/github.ts; this panel holds the form.
 *
 * The token is kept in memory unless the user ticks "remember"; then it is
 * in this browser's localStorage, like the sites themselves. The repository
 * a site was sent to is remembered per site, so the next send updates it
 * without asking again.
 */
const TOKEN_KEY = "kiln:github-token";
const repoKey = (siteId: string) => `kiln:github-repo:${siteId}`;

type Remembered = { owner: string; repo: string; private: boolean };

function readRemembered(siteId: string): Remembered | null {
  try {
    const v = JSON.parse(localStorage.getItem(repoKey(siteId)) ?? "null");
    return v && typeof v.owner === "string" && typeof v.repo === "string"
      ? { owner: v.owner, repo: v.repo, private: v.private !== false }
      : null;
  } catch {
    return null;
  }
}

type Status =
  | { kind: "idle" }
  | { kind: "running"; step: PublishStep }
  | { kind: "confirm"; repo: string }
  | { kind: "done"; result: PublishResult }
  | { kind: "error"; message: string };

const section = "border-b border-[#ececee] px-5 py-5";
const hint = "text-[11px] leading-snug text-[#8b949e]";
const control =
  "w-full rounded border border-[#e4e4e7] bg-white px-2 py-1.5 text-[13px] text-[#18181b] outline-none focus:border-[#6366f1] focus:ring-2 focus:ring-[#6366f1]/15";
const link = "font-medium text-[#4f46e5] underline-offset-2 hover:underline";

const ERROR_KEYS: Record<GitHubError["code"], UIKey> = {
  token: "github_token",
  permission: "github_permission",
  exists: "github_exists",
  notOwner: "github_notOwner",
  name: "github_name",
  rateLimit: "github_rateLimit",
  network: "github_network",
  branchMoved: "github_branchMoved",
  unknown: "github_unknown",
};

/**
 * The commit lands in the user's (or their client's) repository; like the
 * project's files, it does not name the studio.
 */
export function commitMessage(target: ProjectType): string {
  return `Update the site (${target === "astro" ? "Astro" : "Next.js"})`;
}

function stepText(lang: Lang, s: PublishStep): string {
  if (s.step === "uploading") {
    return s.total ? ui(lang, "githubStepUpload", { done: s.done, total: s.total }) : ui(lang, "githubStepCommit");
  }
  return ui(lang, s.step === "checking" ? "githubStepCheck" : s.step === "creating" ? "githubStepCreate" : "githubStepCommit");
}

export function GitHubPanel({
  lang,
  siteId,
  siteTitle,
  projectType,
  onProjectType,
  prepare,
  onSent,
  onClose,
}: {
  lang: Lang;
  siteId: string;
  siteTitle: string;
  projectType: ProjectType;
  onProjectType: (kind: ProjectType) => void;
  /** The site as it will be exported, or null after the editor's own notice. */
  prepare: () => Site | null;
  /** Called with the site after a send, as after a download. */
  onSent?: (site: Site) => void;
  onClose: () => void;
}) {
  const [token, setToken] = useState("");
  const [remember, setRemember] = useState(false);
  const [remembered, setRemembered] = useState<Remembered | null>(null);
  const [repo, setRepo] = useState(() => repoName(siteTitle));
  const [isPrivate, setPrivate] = useState(true);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const running = useRef(false);

  // localStorage is read after the first render (it exists only on the client).
  useEffect(() => {
    try {
      const saved = localStorage.getItem(TOKEN_KEY);
      if (saved) {
        setToken(saved);
        setRemember(true);
      }
    } catch {
      // Without storage the token is typed in each time.
    }
    const r = readRemembered(siteId);
    setRemembered(r);
    if (r) {
      setRepo(r.repo);
      setPrivate(r.private);
    }
  }, [siteId]);

  const saveToken = (value: string, keep: boolean) => {
    try {
      if (keep && value.trim()) localStorage.setItem(TOKEN_KEY, value.trim());
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      // The send still works; only the token is not kept.
    }
  };

  const send = async (overwrite: boolean) => {
    if (running.current) return;
    const site = prepare();
    if (!site) return;
    running.current = true;
    setStatus({ kind: "running", step: { step: "checking" } });
    try {
      // The export code loads on the first send, as it does for the zip.
      const { exportFiles } = await import("@/lib/export");
      let project: ReturnType<typeof exportFiles>;
      try {
        project = exportFiles(site, projectType);
      } catch (err) {
        setStatus({ kind: "error", message: `${ui(lang, "exportError")} ${exportErrorDetail(lang, err)}` });
        return;
      }
      const result = await publishToGitHub({
        token,
        repo: repo.trim(),
        private: isPrivate,
        files: project.files,
        assets: project.assets,
        message: commitMessage(projectType),
        description: site.meta.description,
        overwrite,
        knownOwner: remembered?.repo === repo.trim() ? remembered.owner : undefined,
        onProgress: (step) => setStatus({ kind: "running", step }),
      });
      const next = { owner: result.owner, repo: result.repo, private: isPrivate };
      try {
        localStorage.setItem(repoKey(siteId), JSON.stringify(next));
      } catch {
        // Next time it asks before updating the same repository; nothing else changes.
      }
      setRemembered(next);
      setStatus({ kind: "done", result });
      onSent?.(site);
    } catch (err) {
      if (err instanceof GitHubError && err.code === "exists") {
        setStatus({ kind: "confirm", repo: repo.trim() });
      } else {
        const code = err instanceof GitHubError ? err.code : "unknown";
        setStatus({
          kind: "error",
          message: ui(lang, ERROR_KEYS[code] ?? "github_unknown", { repo: repo.trim() }),
        });
      }
    } finally {
      running.current = false;
    }
  };

  const nameOk = validRepoName(repo.trim());
  const canSend = token.trim().length > 0 && nameOk && status.kind !== "running";

  return (
    <aside className="kiln-panel flex h-full w-full flex-col overflow-y-auto bg-white">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-[#ececee] bg-white/95 px-5 py-3.5 backdrop-blur">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#18181b]">{ui(lang, "githubTitle")}</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-2.5 py-1 text-[12px] font-medium text-[#71717a] hover:bg-[#f4f4f5] hover:text-[#18181b]"
        >
          {ui(lang, "close")}
        </button>
      </header>

      <form
        className={`${section} flex flex-col gap-3`}
        onSubmit={(e) => {
          e.preventDefault();
          if (canSend) void send(false);
        }}
      >
        <p className={hint}>{ui(lang, "githubIntro")}</p>

        <div className="flex flex-col gap-1">
          <label htmlFor="kiln-github-token" className="text-[12px] text-[#18181b]">
            {ui(lang, "githubToken")}
          </label>
          <input
            id="kiln-github-token"
            className={control}
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={token}
            onChange={(e) => {
              const v = e.currentTarget.value;
              setToken(v);
              if (remember) saveToken(v, true);
            }}
          />
          <span className={hint}>
            <a className={link} href={NEW_TOKEN_URL} target="_blank" rel="noreferrer">
              {ui(lang, "githubTokenCreate")}
            </a>{" "}
            {ui(lang, "githubTokenHelp")}
          </span>
        </div>
        <label className="flex items-center gap-2 text-[12px] text-[#18181b]">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => {
              const keep = e.currentTarget.checked;
              setRemember(keep);
              saveToken(token, keep);
            }}
          />
          {ui(lang, "githubRemember")}
        </label>

        <div className="flex flex-col gap-1">
          <label htmlFor="kiln-github-repo" className="text-[12px] text-[#18181b]">
            {ui(lang, "githubRepo")}
          </label>
          <input
            id="kiln-github-repo"
            className={control}
            value={repo}
            maxLength={100}
            spellCheck={false}
            aria-invalid={!nameOk}
            onChange={(e) => {
              setRepo(e.currentTarget.value);
              if (status.kind === "confirm" || status.kind === "error") setStatus({ kind: "idle" });
            }}
          />
          {!nameOk ? <span className="text-[11px] text-[#d92d20]">{ui(lang, "githubRepoInvalid")}</span> : null}
          {remembered ? (
            <span className={hint}>{ui(lang, "githubLastSent", { repo: `${remembered.owner}/${remembered.repo}` })}</span>
          ) : null}
        </div>

        <label className="flex items-center gap-2 text-[12px] text-[#18181b]">
          <input type="checkbox" checked={isPrivate} onChange={(e) => setPrivate(e.currentTarget.checked)} />
          {ui(lang, "githubPrivate")}
        </label>

        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-[12px] text-[#18181b]">{ui(lang, "githubProjectType")}</legend>
          {(["next", "astro"] as const).map((kind) => (
            <label key={kind} className="flex items-center gap-2 text-[12px] text-[#18181b]">
              <input
                type="radio"
                name="github-project-type"
                checked={projectType === kind}
                onChange={() => onProjectType(kind)}
              />
              {ui(lang, kind === "next" ? "edExportNext" : "edExportAstro")}
            </label>
          ))}
        </fieldset>

        <button type="submit" className={primaryButtonClass} disabled={!canSend}>
          <UploadIcon />
          {status.kind === "running" ? stepText(lang, status.step) : ui(lang, "githubSend")}
        </button>

        {status.kind === "confirm" ? (
          <div role="alert" className="flex flex-col gap-2 rounded-lg border border-[#fedf89] bg-[#fffcf5] p-3">
            <p className="text-[12px] leading-snug text-[#18181b]">{ui(lang, "githubConfirm", { repo: status.repo })}</p>
            <span className="flex gap-2">
              <button type="button" className={primaryButtonClass} onClick={() => void send(true)}>
                {ui(lang, "githubConfirmYes")}
              </button>
              <button type="button" className={buttonClass} onClick={() => setStatus({ kind: "idle" })}>
                {ui(lang, "githubCancel")}
              </button>
            </span>
          </div>
        ) : null}

        {status.kind === "error" ? (
          <p role="alert" className="text-[12px] leading-snug text-[#d92d20]">
            {status.message}
          </p>
        ) : null}
      </form>

      {status.kind === "done" ? (
        <section className={`${section} flex flex-col gap-3`} aria-live="polite">
          <p className="text-[13px] font-medium text-[#18181b]">
            {ui(lang, status.result.created ? "githubDoneCreated" : "githubDoneUpdated")}{" "}
            <a className={link} href={status.result.url} target="_blank" rel="noreferrer">
              {status.result.owner}/{status.result.repo}
            </a>
          </p>
          <p className={hint}>{ui(lang, "githubDeployIntro", { repo: `${status.result.owner}/${status.result.repo}` })}</p>
          <span className="flex flex-wrap gap-2">
            <a className={buttonClass} href={VERCEL_NEW_URL} target="_blank" rel="noreferrer">
              <ExternalIcon />
              {ui(lang, "githubDeployVercel")}
            </a>
            <a className={buttonClass} href={NETLIFY_NEW_URL} target="_blank" rel="noreferrer">
              <ExternalIcon />
              {ui(lang, "githubDeployNetlify")}
            </a>
          </span>
          <p className={hint}>{ui(lang, "githubDeployAfter")}</p>
        </section>
      ) : null}
    </aside>
  );
}
