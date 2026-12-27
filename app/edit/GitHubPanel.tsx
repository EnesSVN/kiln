import { useEffect, useState } from "react";
import type { ProjectType } from "@/lib/export";
import {
  NETLIFY_NEW_URL,
  NEW_TOKEN_URL,
  type PublishStep,
  VERCEL_NEW_URL,
  repoName,
  validRepoName,
} from "@/lib/github";
import { type Lang, type UIKey, ui } from "@/lib/i18n";
import { buttonClass, primaryButtonClass } from "./edit-utils";
import { type GitHubJob, type Remembered, type SendRequest, TOKEN_KEY, readRemembered } from "./hooks/useGitHubPublish";
import { ExternalIcon, UploadIcon } from "./icons";

/**
 * "Send to GitHub" panel: puts the exported project into a repository in
 * the user's own GitHub account, then points to Vercel or Netlify to put it
 * online. The send itself runs in the page (hooks/useGitHubPublish.ts), so
 * it carries on, and its result stays, when the panel closes; this panel
 * holds the form. The page mounts it once per site (key = site id), so a
 * site's repository name never carries over to another site.
 *
 * The token is kept in memory unless the user ticks "remember"; then it is
 * in this browser's localStorage, like the sites themselves.
 */

const section = "border-b border-[#ececee] px-5 py-5";
const hint = "text-[11px] leading-snug text-[#8b949e]";
const control =
  "w-full rounded border border-[#e4e4e7] bg-white px-2 py-1.5 text-[13px] text-[#18181b] outline-none focus:border-[#6366f1] focus:ring-2 focus:ring-[#6366f1]/15";
const link = "font-medium text-[#4f46e5] underline-offset-2 hover:underline";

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
  job,
  busy,
  onSend,
  onDismiss,
  onClose,
}: {
  lang: Lang;
  siteId: string;
  siteTitle: string;
  projectType: ProjectType;
  onProjectType: (kind: ProjectType) => void;
  /** The page's send, whichever site it is for; this panel shows it only for its own site. */
  job: GitHubJob | null;
  /** A send is running (for any site): another one waits for it. */
  busy: boolean;
  onSend: (request: SendRequest) => void;
  onDismiss: (siteId: string) => void;
  onClose: () => void;
}) {
  const [token, setToken] = useState("");
  const [remember, setRemember] = useState(false);
  const [remembered, setRemembered] = useState<Remembered | null>(null);
  const [repo, setRepo] = useState(() => repoName(siteTitle));
  const [isPrivate, setPrivate] = useState(true);
  const mine = job && job.siteId === siteId ? job : null;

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

  // After a send the remembered repository (and its real visibility) is the one just written.
  useEffect(() => {
    if (mine?.kind !== "done") return;
    const r = readRemembered(siteId);
    setRemembered(r);
    if (r) setPrivate(r.private);
  }, [mine, siteId]);

  const saveToken = (value: string, keep: boolean) => {
    try {
      if (keep && value.trim()) localStorage.setItem(TOKEN_KEY, value.trim());
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      // The send still works; only the token is not kept.
    }
  };

  const nameOk = validRepoName(repo.trim());
  const canSend = token.trim().length > 0 && nameOk && !busy;
  const request = (overwrite: boolean): SendRequest => ({
    siteId,
    token,
    repo: repo.trim(),
    private: isPrivate,
    target: projectType,
    overwrite,
  });
  /** A confirmation or an error is about what the form said then: editing the form clears it. */
  const edited = () => {
    if (mine && (mine.kind === "confirm" || mine.kind === "error")) onDismiss(siteId);
  };

  const otherSiteRunning = busy && job?.kind === "running" && job.siteId !== siteId;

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
          if (canSend) onSend(request(false));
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
              edited();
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
              edited();
            }}
          />
          {!nameOk ? <span className="text-[11px] text-[#d92d20]">{ui(lang, "githubRepoInvalid")}</span> : null}
          {remembered ? (
            <span className={hint}>{ui(lang, "githubLastSent", { repo: `${remembered.owner}/${remembered.repo}` })}</span>
          ) : null}
        </div>

        <label className="flex items-center gap-2 text-[12px] text-[#18181b]">
          <input
            type="checkbox"
            checked={isPrivate}
            onChange={(e) => {
              setPrivate(e.currentTarget.checked);
              edited();
            }}
          />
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
                onChange={() => {
                  onProjectType(kind);
                  edited();
                }}
              />
              {ui(lang, kind === "next" ? "edExportNext" : "edExportAstro")}
            </label>
          ))}
        </fieldset>

        <button type="submit" className={primaryButtonClass} disabled={!canSend}>
          <UploadIcon />
          {mine?.kind === "running" ? stepText(lang, mine.step) : ui(lang, "githubSend")}
        </button>
        {otherSiteRunning ? <p className={hint}>{ui(lang, "githubBusyOther", { repo: job.repo })}</p> : null}

        {mine?.kind === "confirm" ? (
          <div role="alert" className="flex flex-col gap-2 rounded-lg border border-[#fedf89] bg-[#fffcf5] p-3">
            <p className="text-[12px] leading-snug text-[#18181b]">
              {ui(lang, "githubConfirm", { repo: mine.request.repo })}
            </p>
            {mine.existingPrivate !== mine.request.private ? (
              <p className="text-[12px] font-medium leading-snug text-[#b54708]">
                {ui(lang, mine.existingPrivate ? "githubConfirmIsPrivate" : "githubConfirmIsPublic")}
              </p>
            ) : null}
            <span className="flex gap-2">
              <button
                type="button"
                className={primaryButtonClass}
                disabled={busy}
                onClick={() => onSend({ ...mine.request, overwrite: true })}
              >
                {ui(lang, "githubConfirmYes")}
              </button>
              <button type="button" className={buttonClass} onClick={() => onDismiss(siteId)}>
                {ui(lang, "githubCancel")}
              </button>
            </span>
          </div>
        ) : null}

        {mine?.kind === "error" ? (
          <p role="alert" className="text-[12px] leading-snug text-[#d92d20]">
            {mine.code === "export"
              ? `${ui(lang, "exportError")} ${mine.detail ?? ""}`
              : ui(lang, `github_${mine.code}` as UIKey, { repo: mine.repo })}
          </p>
        ) : null}
      </form>

      {mine?.kind === "done" ? (
        <section className={`${section} flex flex-col gap-3`} aria-live="polite">
          <p className="text-[13px] font-medium text-[#18181b]">
            {ui(lang, mine.result.created ? "githubDoneCreated" : "githubDoneUpdated")}{" "}
            <a className={link} href={mine.result.url} target="_blank" rel="noreferrer">
              {mine.result.owner}/{mine.result.repo}
            </a>
          </p>
          {!mine.result.private ? <p className={hint}>{ui(lang, "githubDonePublic")}</p> : null}
          <p className={hint}>{ui(lang, "githubDeployIntro", { repo: `${mine.result.owner}/${mine.result.repo}` })}</p>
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
