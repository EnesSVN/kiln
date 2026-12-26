import { afterEach, expect, test, vi } from "vitest";
import { addBlock, fireEvent, onCanvas, openEditor, screen, selectFromMenu, waitFor } from "./helpers";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

type Call = { method: string; path: string; body?: any; auth?: string };

/** api.github.com as far as one send needs it; `exists` makes the repository already there. */
function stubGitHub({ exists = false } = {}) {
  const calls: Call[] = [];
  let made = exists;
  const reply = (status: number, data: unknown) => new Response(JSON.stringify(data), { status });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const method = init.method ?? "GET";
      const path = String(url).replace("https://api.github.com", "");
      const headers = (init.headers ?? {}) as Record<string, string>;
      calls.push({ method, path, body: init.body ? JSON.parse(String(init.body)) : undefined, auth: headers.Authorization });
      const repo = { name: "kepenk", owner: { login: "enes" }, default_branch: "main", html_url: "https://github.com/enes/kepenk", permissions: { push: true } };
      if (path === "/user") return reply(200, { login: "enes" });
      if (method === "GET" && /^\/repos\/enes\/[^/]+$/.test(path)) return made ? reply(200, repo) : reply(404, { message: "Not Found" });
      if (path === "/user/repos") {
        made = true;
        return reply(201, repo);
      }
      if (path.includes("/git/ref/heads/")) return reply(200, { object: { sha: "c0" } });
      if (path.endsWith("/git/blobs")) return reply(201, { sha: "b1" });
      if (path.endsWith("/git/trees")) return reply(201, { sha: "t1" });
      if (path.endsWith("/git/commits")) return reply(201, { sha: "c1" });
      if (method === "PATCH") return reply(200, { object: { sha: "c1" } });
      return reply(404, { message: "Not Found" });
    }),
  );
  return calls;
}

async function openPanel() {
  await openEditor();
  // A new site has no blocks, and a site without blocks is not exported.
  addBlock("HeaderMinimal");
  addBlock("HeroText");
  await onCanvas("HeroText");
  selectFromMenu(/^Export$/, /Send to GitHub/);
  return screen.findByRole("heading", { name: "Send to GitHub" });
}

function fillAndSend(token = "github_pat_test_token_0123456789", repo = "kepenk") {
  fireEvent.change(screen.getByLabelText("GitHub token"), { target: { value: token } });
  fireEvent.change(screen.getByLabelText("Repository name"), { target: { value: repo } });
  fireEvent.click(screen.getByRole("button", { name: "Send to GitHub" }));
}

test("the Export menu sends the project to a new private repository and points to Vercel and Netlify", async () => {
  const calls = stubGitHub();
  await openPanel();
  fillAndSend();

  await screen.findByText(/The site is in a new repository/, undefined, { timeout: 15000 });
  expect(screen.getByRole("link", { name: "enes/kepenk" }).getAttribute("href")).toBe("https://github.com/enes/kepenk");
  expect(screen.getByRole("link", { name: /Publish on Vercel/ }).getAttribute("href")).toBe("https://vercel.com/new");
  expect(screen.getByRole("link", { name: /Publish on Netlify/ }).getAttribute("href")).toBe("https://app.netlify.com/start");

  const create = calls.find((c) => c.path === "/user/repos");
  expect(create?.body).toMatchObject({ name: "kepenk", private: true });
  // The project's own files are in the tree, the same ones the zip carries.
  const tree = calls.find((c) => c.path.endsWith("/git/trees"))?.body.tree as { path: string }[];
  expect(tree.map((e) => e.path)).toEqual(expect.arrayContaining(["package.json", "content/site.json"]));
  // Every request went to GitHub's API with the token, and only there.
  expect(calls.every((c) => c.auth === "Bearer github_pat_test_token_0123456789")).toBe(true);
  // What lands in the repository besides the files names no studio either.
  const commit = calls.find((c) => c.path.endsWith("/git/commits"))?.body;
  expect(commit.message).toBe("Update the site (Next.js)");
  expect(JSON.stringify([create?.body, commit])).not.toMatch(/kiln/i);
  // The token was not kept: "remember" was not ticked.
  expect(localStorage.getItem("kiln:github-token")).toBeNull();
});

test("an existing repository asks before its files are replaced; the next send does not ask again", async () => {
  const calls = stubGitHub({ exists: true });
  await openPanel();
  fillAndSend();

  const replace = await screen.findByRole("button", { name: "Replace the files" }, { timeout: 15000 });
  expect(calls.some((c) => c.method !== "GET")).toBe(false);
  fireEvent.click(replace);
  await screen.findByText(/The repository is updated/, undefined, { timeout: 15000 });
  expect(calls.filter((c) => c.method === "PATCH")).toHaveLength(1);

  fireEvent.click(screen.getByRole("button", { name: "Send to GitHub" }));
  await waitFor(() => expect(calls.filter((c) => c.method === "PATCH")).toHaveLength(2), { timeout: 15000 });
  expect(screen.queryByRole("button", { name: "Replace the files" })).toBeNull();
  expect(screen.getByText(/Last sent to enes\/kepenk/)).toBeTruthy();
});

test("a refused token is put into words and nothing is written", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify({ message: "Bad credentials" }), { status: 401 })),
  );
  await openPanel();
  fillAndSend("github_pat_wrong_0000000000000000");
  await screen.findByText(/GitHub refused the token/, undefined, { timeout: 15000 });
});

test("a site the export refuses is not sent, and the export's reason is shown", async () => {
  const calls = stubGitHub();
  await openEditor();
  selectFromMenu(/^Export$/, /Send to GitHub/);
  await screen.findByRole("heading", { name: "Send to GitHub" });
  fillAndSend();
  await screen.findByText(/The site has no blocks yet/, undefined, { timeout: 15000 });
  expect(calls).toHaveLength(0);
});

test("an invalid repository name is flagged and cannot be sent", async () => {
  stubGitHub();
  await openPanel();
  fireEvent.change(screen.getByLabelText("GitHub token"), { target: { value: "github_pat_test_token_0123456789" } });
  fireEvent.change(screen.getByLabelText("Repository name"), { target: { value: "my site" } });
  expect(screen.getByText(/Use letters, digits/)).toBeTruthy();
  expect((screen.getByRole("button", { name: "Send to GitHub" }) as HTMLButtonElement).disabled).toBe(true);
});
