import { truncateSlug } from "./pages-core.mjs";

/**
 * Sends an exported project to the user's own GitHub repository, from the
 * browser. No Kiln server is involved: the request goes from this tab
 * straight to api.github.com with the user's own token, and the token is
 * never sent anywhere else.
 *
 * Why a personal access token and not "Sign in with GitHub": GitHub's OAuth
 * token exchange (web flow and device flow alike) cannot be called from a
 * browser — those endpoints send no CORS headers and the web flow needs a
 * client secret. Both would need a server of ours, and Kiln has none on
 * purpose. api.github.com itself does allow browser calls, so a token the
 * user creates and pastes keeps the whole flow in the tab.
 *
 * The commit is built with the Git Data API in a fixed number of requests:
 * text files go inline in one tree request, only binary assets (images)
 * become blobs. One commit per send; the branch moves forward to it with an
 * ordinary update (never a force update), so earlier sends stay in the
 * repository's history.
 */

export const GITHUB_API = "https://api.github.com";

/** A fine-grained token form with Kiln's permissions filled in. */
export const NEW_TOKEN_URL =
  "https://github.com/settings/personal-access-tokens/new?name=Kiln&description=Send+sites+from+the+Kiln+editor&expires_in=90&contents=write&administration=write";

export const VERCEL_NEW_URL = "https://vercel.com/new";
export const NETLIFY_NEW_URL = "https://app.netlify.com/start";

/** The codes the editor turns into a sentence in its own language (github_<code>). */
export type GitHubErrorCode =
  | "token"
  | "tokenFormat"
  | "permission"
  | "exists"
  | "notOwner"
  | "name"
  | "rateLimit"
  | "network"
  | "branchMoved"
  | "unknown";

export class GitHubError extends Error {
  code: GitHubErrorCode;
  status?: number;
  /** With "exists": whether the repository that is already there is private. */
  existingPrivate?: boolean;
  constructor(code: GitHubErrorCode, message: string, status?: number, existingPrivate?: boolean) {
    super(message);
    this.name = "GitHubError";
    this.code = code;
    this.status = status;
    this.existingPrivate = existingPrivate;
  }
}

/**
 * A token goes into an HTTP header, which takes only printable ASCII; a
 * browser throws before sending anything else, and that read as "could not
 * reach GitHub". GitHub's tokens are letters, digits and "_".
 */
export function validTokenShape(token: string): boolean {
  return /^[A-Za-z0-9_]{20,255}$/.test(token.trim());
}

/** The steps the editor shows while a send is running. */
export type PublishStep =
  | { step: "checking" }
  | { step: "creating" }
  | { step: "uploading"; done: number; total: number }
  | { step: "committing" };

export type PublishInput = {
  token: string;
  repo: string;
  private: boolean;
  /** Text files, by path. */
  files: Record<string, string>;
  /** Binary files as base64, by path. */
  assets: Record<string, string>;
  message: string;
  description?: string;
  /**
   * The repository already exists and the user agreed to replace its files
   * (and keep its visibility). Without it an existing repository stops the
   * send with "exists".
   */
  overwrite?: boolean;
  /**
   * The account this site was sent to before. Its repository of the same
   * name is updated without asking again; on another account, or when the
   * repository's visibility is not the one asked for, it still stops with
   * "exists".
   */
  knownOwner?: string;
  fetch?: typeof fetch;
  onProgress?: (p: PublishStep) => void;
  /** Waits between retries; tests pass a no-op. */
  sleep?: (ms: number) => Promise<void>;
};

export type PublishResult = {
  owner: string;
  repo: string;
  branch: string;
  url: string;
  commit: string;
  created: boolean;
  /** The repository's real visibility after the send. */
  private: boolean;
};

/**
 * The default repository name: the same slug as the zip's name and the
 * project's package.json ("Kepenk Atölyesi" -> "kepenk-atolyesi").
 */
export function repoName(title: string): string {
  return truncateSlug(title, 60) || "site";
}

/** GitHub's rules: letters, digits, "-", "_" and "."; at most 100 characters; not "." or "..". */
export function validRepoName(name: string): boolean {
  return /^[A-Za-z0-9._-]{1,100}$/.test(name) && name !== "." && name !== "..";
}

type Call = (method: string, path: string, body?: unknown) => Promise<{ status: number; data: any }>;

function caller(token: string, fetchImpl: typeof fetch): Call {
  return async (method, path, body) => {
    let res: Response;
    try {
      res = await fetchImpl(`${GITHUB_API}${path}`, {
        method,
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token.trim()}`,
          "X-GitHub-Api-Version": "2022-11-28",
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (err) {
      throw new GitHubError("network", `[github] ${method} ${path}: ${(err as Error)?.message ?? err}`);
    }
    let data: any = null;
    const text = await res.text();
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = { message: text };
      }
    }
    if (res.status === 401) throw new GitHubError("token", "[github] the token was refused", 401);
    if (
      res.status === 429 ||
      (res.status === 403 && res.headers.get("x-ratelimit-remaining") === "0") ||
      (res.status === 403 && /rate limit/i.test(String(data?.message ?? "")))
    ) {
      throw new GitHubError("rateLimit", "[github] rate limited", res.status);
    }
    return { status: res.status, data };
  };
}

function fail(status: number, data: any, what: string): never {
  const message = `[github] ${what}: ${status} ${data?.message ?? ""}`.trim();
  if (status === 403 || status === 404) throw new GitHubError("permission", message, status);
  throw new GitHubError("unknown", message, status);
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Runs `work` over `items` with at most `limit` running at once, in order of results. */
async function inBatches<T, R>(items: T[], limit: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await work(items[i]);
    }
  });
  await Promise.all(runners);
  return results;
}

/**
 * The tip of the default branch. A repository created a moment ago may not
 * answer yet (GitHub creates the first commit in the background), so it is
 * asked a few times. An existing empty repository has no branch at all: it
 * gets a first commit through the contents API, which works on empty
 * repositories where the Git Data API does not.
 */
async function branchTip(call: Call, owner: string, repo: string, branch: string, sleep: (ms: number) => Promise<void>) {
  const path = `/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(branch)}`;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const { status, data } = await call("GET", path);
    if (status === 200) return data.object.sha as string;
    if (status === 409) {
      // "Git Repository is empty."
      const made = await call("PUT", `/repos/${owner}/${repo}/contents/README.md`, {
        message: "Initial commit",
        content: btoaUtf8(`# ${repo}\n`),
        branch,
      });
      if (made.status !== 201 && made.status !== 200) fail(made.status, made.data, "first commit");
      return made.data.commit.sha as string;
    }
    if (status !== 404) fail(status, data, "branch");
    await sleep(500 * (attempt + 1));
  }
  throw new GitHubError("unknown", `[github] branch ${branch} did not appear`);
}

function btoaUtf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

export async function publishToGitHub(input: PublishInput): Promise<PublishResult> {
  const fetchImpl = input.fetch ?? globalThis.fetch.bind(globalThis);
  const sleep = input.sleep ?? wait;
  const progress = input.onProgress ?? (() => {});
  const name = input.repo.trim();
  if (!validRepoName(name)) throw new GitHubError("name", `[github] invalid repository name: ${name}`);
  if (!validTokenShape(input.token)) throw new GitHubError("tokenFormat", "[github] the token has characters a token cannot have");
  const call = caller(input.token, fetchImpl);

  progress({ step: "checking" });
  const me = await call("GET", "/user");
  if (me.status !== 200) fail(me.status, me.data, "user");
  const owner: string = me.data.login;

  let created = false;
  let repo = await call("GET", `/repos/${owner}/${name}`);
  if (repo.status === 200) {
    // A token limited to other repositories can still see a public one.
    if (repo.data?.permissions && repo.data.permissions.push === false) {
      throw new GitHubError("notOwner", `[github] no write access to ${owner}/${name}`, 403);
    }
    // A send never changes a repository's visibility: an existing public
    // repository stays public even with "private" ticked, so that is asked.
    const existingPrivate = repo.data?.private === true;
    const sameAsBefore = input.knownOwner === owner && existingPrivate === input.private;
    if (!input.overwrite && !sameAsBefore) {
      throw new GitHubError("exists", `[github] ${owner}/${name} already exists`, 200, existingPrivate);
    }
  } else if (repo.status === 404) {
    progress({ step: "creating" });
    const made = await call("POST", "/user/repos", {
      name,
      private: input.private,
      description: input.description?.slice(0, 350) || undefined,
      auto_init: true,
    });
    if (made.status === 422) {
      const text = JSON.stringify(made.data ?? {});
      if (/already exists/i.test(text)) throw new GitHubError("exists", `[github] ${owner}/${name} already exists`, 422);
      throw new GitHubError("name", `[github] repository not created: ${text}`, 422);
    }
    if (made.status !== 201) fail(made.status, made.data, "create repository");
    repo = made;
    created = true;
  } else {
    fail(repo.status, repo.data, "repository");
  }

  const fullOwner: string = repo.data?.owner?.login ?? owner;
  const repoNameOut: string = repo.data?.name ?? name;
  const branch: string = repo.data?.default_branch || "main";
  const parent = await branchTip(call, fullOwner, repoNameOut, branch, sleep);

  const assetPaths = Object.keys(input.assets);
  let uploaded = 0;
  progress({ step: "uploading", done: 0, total: assetPaths.length });
  const blobShas = await inBatches(assetPaths, 3, async (path) => {
    const { status, data } = await call("POST", `/repos/${fullOwner}/${repoNameOut}/git/blobs`, {
      content: input.assets[path],
      encoding: "base64",
    });
    if (status !== 201) fail(status, data, `upload ${path}`);
    uploaded += 1;
    progress({ step: "uploading", done: uploaded, total: assetPaths.length });
    return data.sha as string;
  });

  progress({ step: "committing" });
  // No base_tree: the commit holds exactly the exported project. Files from
  // an earlier send that the site no longer has (a deleted page) go away.
  const tree = [
    ...Object.entries(input.files).map(([path, content]) => ({ path, mode: "100644", type: "blob", content })),
    ...assetPaths.map((path, i) => ({ path, mode: "100644", type: "blob", sha: blobShas[i] })),
  ];
  const madeTree = await call("POST", `/repos/${fullOwner}/${repoNameOut}/git/trees`, { tree });
  if (madeTree.status !== 201) fail(madeTree.status, madeTree.data, "tree");

  const commit = await call("POST", `/repos/${fullOwner}/${repoNameOut}/git/commits`, {
    message: input.message,
    tree: madeTree.data.sha,
    parents: [parent],
  });
  if (commit.status !== 201) fail(commit.status, commit.data, "commit");

  const moved = await call("PATCH", `/repos/${fullOwner}/${repoNameOut}/git/refs/heads/${encodeURIComponent(branch)}`, {
    sha: commit.data.sha,
    force: false,
  });
  if (moved.status === 422) {
    // Someone pushed to the branch while this send was running.
    throw new GitHubError("branchMoved", `[github] ${branch} moved during the send`, 422);
  }
  if (moved.status !== 200) fail(moved.status, moved.data, "update branch");

  return {
    owner: fullOwner,
    repo: repoNameOut,
    branch,
    url: repo.data?.html_url ?? `https://github.com/${fullOwner}/${repoNameOut}`,
    commit: commit.data.sha,
    created,
    private: created ? input.private : repo.data?.private === true,
  };
}
