import assert from "node:assert/strict";
import test from "node:test";
import { GitHubError, NEW_TOKEN_URL, publishToGitHub, repoName, validRepoName } from "../.test-build/lib/github.js";

/**
 * A small stand-in for api.github.com: it keeps repositories, refs and the
 * objects created, and records every request. Each test changes only the
 * answer it is about.
 */
function fakeGitHub({ login = "enes", repos = {}, override = () => null } = {}) {
  const calls = [];
  let n = 0;
  const sha = (kind) => `${kind}${++n}`;
  const state = { repos: structuredClone(repos), blobs: {}, trees: {}, commits: {} };

  async function fetchImpl(url, init = {}) {
    const method = init.method ?? "GET";
    const path = url.replace("https://api.github.com", "");
    const body = init.body ? JSON.parse(init.body) : undefined;
    calls.push({ method, path, body, headers: init.headers });
    const reply = (status, data, headers = {}) =>
      new Response(data === undefined ? "" : JSON.stringify(data), { status, headers });

    const custom = override({ method, path, body, calls });
    if (custom) return reply(custom.status, custom.data, custom.headers);

    if (method === "GET" && path === "/user") return reply(200, { login });
    let m = path.match(/^\/repos\/([^/]+)\/([^/]+)$/);
    if (m && method === "GET") {
      const r = state.repos[m[2]];
      return r ? reply(200, r.info) : reply(404, { message: "Not Found" });
    }
    if (method === "POST" && path === "/user/repos") {
      const init = sha("c");
      state.repos[body.name] = {
        info: { name: body.name, owner: { login }, default_branch: "main", html_url: `https://github.com/${login}/${body.name}`, private: body.private },
        refs: { main: init },
        lagging: 1,
      };
      return reply(201, state.repos[body.name].info);
    }
    m = path.match(/^\/repos\/[^/]+\/([^/]+)\/(.*)$/);
    if (!m) return reply(404, { message: "Not Found" });
    const r = state.repos[m[1]];
    const rest = m[2];
    if (method === "GET" && rest.startsWith("git/ref/heads/")) {
      if (r.lagging) {
        r.lagging -= 1;
        return reply(404, { message: "Not Found" });
      }
      const tip = r.refs[decodeURIComponent(rest.slice("git/ref/heads/".length))];
      return tip ? reply(200, { object: { sha: tip } }) : reply(409, { message: "Git Repository is empty." });
    }
    if (method === "PUT" && rest.startsWith("contents/")) {
      const c = sha("c");
      r.refs[body.branch] = c;
      r.firstCommit = c;
      return reply(201, { commit: { sha: c } });
    }
    if (method === "POST" && rest === "git/blobs") {
      const b = sha("b");
      state.blobs[b] = body;
      return reply(201, { sha: b });
    }
    if (method === "POST" && rest === "git/trees") {
      const t = sha("t");
      state.trees[t] = body;
      return reply(201, { sha: t });
    }
    if (method === "POST" && rest === "git/commits") {
      const c = sha("c");
      state.commits[c] = body;
      return reply(201, { sha: c });
    }
    if (method === "PATCH" && rest.startsWith("git/refs/heads/")) {
      const branch = decodeURIComponent(rest.slice("git/refs/heads/".length));
      r.refs[branch] = body.sha;
      return reply(200, { object: { sha: body.sha } });
    }
    return reply(404, { message: "Not Found" });
  }
  return { fetch: fetchImpl, calls, state };
}

const existing = (name, extra = {}) => ({
  [name]: {
    info: { name, owner: { login: "enes" }, default_branch: "main", html_url: `https://github.com/enes/${name}`, private: true, permissions: { push: true }, ...extra },
    refs: { main: "c-old" },
  },
});

const input = (gh, extra = {}) => ({
  token: " github_pat_abcdefghijklmnopqrstuvwxyz ",
  repo: "kepenk",
  private: true,
  files: { "package.json": "{}\n", "app/page.tsx": "export default function Page() { return null; }\n" },
  assets: { "public/logo.png": "iVBORw0KGgo=" },
  message: "Update the site from Kiln (Next.js)",
  fetch: gh.fetch,
  sleep: async () => {},
  ...extra,
});

test("a new repository: created private, every file in one commit on its first commit, the branch moved without force", async () => {
  const gh = fakeGitHub();
  const steps = [];
  const result = await publishToGitHub(input(gh, { onProgress: (s) => steps.push(s.step) }));

  assert.deepEqual(result, {
    owner: "enes",
    repo: "kepenk",
    branch: "main",
    url: "https://github.com/enes/kepenk",
    commit: result.commit,
    created: true,
    private: true,
  });
  const create = gh.calls.find((c) => c.path === "/user/repos");
  assert.equal(create.body.private, true);
  assert.equal(create.body.auto_init, true);
  // The token goes only to api.github.com, trimmed, as a bearer token.
  assert.ok(gh.calls.every((c) => c.headers.Authorization === "Bearer github_pat_abcdefghijklmnopqrstuvwxyz"));

  const tree = Object.values(gh.state.trees)[0];
  assert.equal(tree.base_tree, undefined, "the commit holds exactly the exported project");
  const paths = tree.tree.map((e) => e.path).sort();
  assert.deepEqual(paths, ["app/page.tsx", "package.json", "public/logo.png"]);
  assert.equal(tree.tree.find((e) => e.path === "package.json").content, "{}\n");
  const logo = tree.tree.find((e) => e.path === "public/logo.png");
  assert.equal(gh.state.blobs[logo.sha].encoding, "base64");
  assert.equal(gh.state.blobs[logo.sha].content, "iVBORw0KGgo=");

  const commit = gh.state.commits[result.commit];
  assert.equal(commit.message, "Update the site from Kiln (Next.js)");
  assert.equal(commit.parents.length, 1, "built on the repository's first commit");
  const patch = gh.calls.find((c) => c.method === "PATCH");
  assert.deepEqual(patch.body, { sha: result.commit, force: false });
  assert.equal(gh.state.repos.kepenk.refs.main, result.commit);
  assert.deepEqual([...new Set(steps)], ["checking", "creating", "uploading", "committing"]);
});

test("only binary assets become blobs: text files go inline in the tree", async () => {
  const gh = fakeGitHub();
  await publishToGitHub(input(gh, { assets: {} }));
  assert.equal(gh.calls.filter((c) => c.path.endsWith("/git/blobs")).length, 0);
});

test("an existing repository is not touched without the user's yes", async () => {
  const gh = fakeGitHub({ repos: existing("kepenk") });
  await assert.rejects(publishToGitHub(input(gh)), (err) => err instanceof GitHubError && err.code === "exists");
  assert.ok(gh.calls.every((c) => c.method === "GET"), "nothing was written");
});

test("an existing repository is updated after the yes, on top of its history", async () => {
  const gh = fakeGitHub({ repos: existing("kepenk") });
  const result = await publishToGitHub(input(gh, { overwrite: true }));
  assert.equal(result.created, false);
  assert.deepEqual(gh.state.commits[result.commit].parents, ["c-old"]);
  assert.equal(gh.calls.filter((c) => c.path === "/user/repos").length, 0);
});

test("the repository this site was sent to before is updated without asking, but only on the same account", async () => {
  const same = fakeGitHub({ repos: existing("kepenk") });
  const result = await publishToGitHub(input(same, { knownOwner: "enes" }));
  assert.equal(result.created, false);

  const other = fakeGitHub({ login: "someone", repos: existing("kepenk") });
  await assert.rejects(publishToGitHub(input(other, { knownOwner: "enes" })), (err) => err.code === "exists");
});

test("a public repository is never updated as if it were private, even the one sent to before", async () => {
  const gh = fakeGitHub({ repos: existing("kepenk", { private: false }) });
  await assert.rejects(
    publishToGitHub(input(gh, { knownOwner: "enes" })),
    (err) => err instanceof GitHubError && err.code === "exists" && err.existingPrivate === false,
  );
  assert.ok(gh.calls.every((c) => c.method === "GET"), "nothing was written");
  // After the yes it is updated and stays public; the result says so.
  const result = await publishToGitHub(input(gh, { overwrite: true }));
  assert.equal(result.private, false);
  assert.equal(gh.calls.filter((c) => c.method === "PATCH" && c.path === "/repos/enes/kepenk").length, 0, "the visibility was not touched");
});

test("the result carries the repository's real visibility", async () => {
  const made = await publishToGitHub(input(fakeGitHub(), { private: false }));
  assert.equal(made.private, false);
  const known = await publishToGitHub(input(fakeGitHub({ repos: existing("kepenk") }), { knownOwner: "enes" }));
  assert.equal(known.private, true);
});

test("a token with characters no token has is named as such, before any request", async () => {
  for (const token of ["ghp_şğ0123456789012345678", "github_pat_abc def0123456789012345", "short"]) {
    const gh = fakeGitHub();
    await assert.rejects(publishToGitHub(input(gh, { token })), (err) => err.code === "tokenFormat", token);
    assert.equal(gh.calls.length, 0);
  }
});

test("an existing empty repository gets a first commit, then the site", async () => {
  const gh = fakeGitHub({ repos: { kepenk: { ...existing("kepenk").kepenk, refs: {} } } });
  const result = await publishToGitHub(input(gh, { overwrite: true }));
  const first = gh.calls.find((c) => c.method === "PUT");
  assert.ok(first, "the contents API made the first commit");
  assert.deepEqual(gh.state.commits[result.commit].parents, [gh.state.repos.kepenk.firstCommit]);
  assert.equal(gh.state.repos.kepenk.refs.main, result.commit);
});

test("a repository the token cannot write to is reported as such", async () => {
  const gh = fakeGitHub({ repos: existing("kepenk", { permissions: { push: false } }) });
  await assert.rejects(publishToGitHub(input(gh, { overwrite: true })), (err) => err.code === "notOwner");
});

test("errors carry a code the editor can put into words", async () => {
  const cases = [
    [{ status: 401, data: { message: "Bad credentials" } }, (c) => c.path === "/user", "token"],
    [{ status: 403, data: { message: "Resource not accessible by personal access token" } }, (c) => c.path === "/user/repos", "permission"],
    [{ status: 403, data: { message: "API rate limit exceeded" }, headers: { "x-ratelimit-remaining": "0" } }, (c) => c.path === "/user", "rateLimit"],
    [{ status: 429, data: {} }, (c) => c.path.endsWith("/git/trees"), "rateLimit"],
    [{ status: 422, data: { message: "Repository creation failed.", errors: [{ message: "name already exists on this account" }] } }, (c) => c.path === "/user/repos", "exists"],
    [{ status: 422, data: { message: "Repository creation failed.", errors: [{ message: "name is invalid" }] } }, (c) => c.path === "/user/repos", "name"],
    [{ status: 422, data: { message: "Update is not a fast forward" } }, (c) => c.method === "PATCH", "branchMoved"],
    [{ status: 500, data: { message: "Server Error" } }, (c) => c.path.endsWith("/git/commits"), "unknown"],
  ];
  for (const [answer, when, code] of cases) {
    const gh = fakeGitHub({ override: (c) => (when(c) ? answer : null) });
    await assert.rejects(publishToGitHub(input(gh)), (err) => err instanceof GitHubError && err.code === code, code);
  }
});

test("a network failure is its own error, not a crash", async () => {
  const failing = async () => {
    throw new TypeError("Failed to fetch");
  };
  await assert.rejects(publishToGitHub(input({ fetch: failing })), (err) => err.code === "network");
});

test("an invalid name stops before any request", async () => {
  const gh = fakeGitHub();
  await assert.rejects(publishToGitHub(input(gh, { repo: "my site" })), (err) => err.code === "name");
  assert.equal(gh.calls.length, 0);
});

test("the default name is the project's slug; GitHub's naming rules are checked", () => {
  assert.equal(repoName("Kepenk Atölyesi"), "kepenk-atolyesi");
  assert.equal(repoName("Işık & Gölge"), "isik-golge");
  assert.equal(repoName("!!!"), "site");
  assert.ok(validRepoName("kepenk.com_site-2"));
  for (const bad of ["", ".", "..", "my site", "ş", "a".repeat(101)]) assert.equal(validRepoName(bad), false, bad);
});

test("the token link asks only for what a send needs", () => {
  const url = new URL(NEW_TOKEN_URL);
  assert.equal(url.origin + url.pathname, "https://github.com/settings/personal-access-tokens/new");
  assert.equal(url.searchParams.get("contents"), "write");
  assert.equal(url.searchParams.get("administration"), "write");
  const permissions = [...url.searchParams.keys()].filter((k) => !["name", "description", "expires_in"].includes(k));
  assert.deepEqual(permissions.sort(), ["administration", "contents"]);
});
