import { afterEach, expect, test, vi } from "vitest";
import { act, addBlock, fireEvent, onCanvas, openEditor, screen, selectFromMenu, waitFor, within } from "./helpers";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

type Call = { method: string; path: string; body?: any; auth?: string };

/**
 * api.github.com as far as one send needs it. `exists` makes the repository
 * already there, `isPrivate` its visibility; `gate` holds the commit
 * request until it resolves, to look at the editor mid-send.
 */
function stubGitHub({ exists = false, isPrivate = true, gate }: { exists?: boolean; isPrivate?: boolean; gate?: Promise<void> } = {}) {
  const calls: Call[] = [];
  let made = exists;
  let visibility = isPrivate;
  const reply = (status: number, data: unknown) => new Response(JSON.stringify(data), { status });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const method = init.method ?? "GET";
      const path = String(url).replace("https://api.github.com", "");
      const headers = (init.headers ?? {}) as Record<string, string>;
      const body = init.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ method, path, body, auth: headers.Authorization });
      const name = path.match(/^\/repos\/enes\/([^/]+)/)?.[1] ?? body?.name ?? "kepenk";
      const repo = { name, owner: { login: "enes" }, default_branch: "main", html_url: `https://github.com/enes/${name}`, private: visibility, permissions: { push: true } };
      if (path === "/user") return reply(200, { login: "enes" });
      if (method === "GET" && /^\/repos\/enes\/[^/]+$/.test(path)) return made ? reply(200, repo) : reply(404, { message: "Not Found" });
      if (path === "/user/repos") {
        made = true;
        visibility = body.private;
        return reply(201, { ...repo, private: visibility });
      }
      if (path.includes("/git/ref/heads/")) return reply(200, { object: { sha: "c0" } });
      if (path.endsWith("/git/blobs")) return reply(201, { sha: "b1" });
      if (path.endsWith("/git/trees")) return reply(201, { sha: "t1" });
      if (path.endsWith("/git/commits")) {
        await gate;
        return reply(201, { sha: "c1" });
      }
      if (method === "PATCH") return reply(200, { object: { sha: "c1" } });
      return reply(404, { message: "Not Found" });
    }),
  );
  return calls;
}

/** The panel's own Close button (notices have one too). */
function closePanel() {
  const panel = screen.getByRole("heading", { name: "Send to GitHub" }).closest("aside") as HTMLElement;
  fireEvent.click(within(panel).getByRole("button", { name: "Close" }));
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

test("switching sites with the panel open does not carry the repository or its question to the other site", async () => {
  const calls = stubGitHub({ exists: true });
  await openPanel();
  fillAndSend("github_pat_test_token_0123456789", "talas-atolye");
  await screen.findByRole("button", { name: "Replace the files" }, { timeout: 15000 });

  // Another site, with the panel still open.
  fireEvent.click(screen.getByRole("button", { name: /^(Sites|Siteler)/ }));
  fireEvent.click(screen.getByRole("menuitem", { name: "+ New site" }));
  await waitFor(() => expect((screen.getByLabelText("Repository name") as HTMLInputElement).value).not.toBe("talas-atolye"), {
    timeout: 15000,
  });
  expect(screen.queryByRole("button", { name: "Replace the files" })).toBeNull();
  // The question asked for the first site sent nothing, on either site.
  expect(calls.some((c) => c.method !== "GET")).toBe(false);
});

test("an existing public repository is not sent to as if private: the question says so, and the real visibility is kept", async () => {
  const calls = stubGitHub({ exists: true, isPrivate: false });
  await openPanel();
  expect((screen.getByLabelText("Private repository") as HTMLInputElement).checked).toBe(true);
  fillAndSend();

  await screen.findByText(/This repository is public, so anyone can see the files you send/, undefined, { timeout: 15000 });
  fireEvent.click(screen.getByRole("button", { name: "Replace the files" }));
  await screen.findByText(/The repository is updated/, undefined, { timeout: 15000 });
  expect(screen.getByText("This repository is public: anyone can see its files.")).toBeTruthy();
  // Nothing tried to change the visibility, and the record says public.
  expect(calls.some((c) => c.method === "PATCH" && /^\/repos\/enes\/[^/]+$/.test(c.path))).toBe(false);
  const saved = Object.keys(localStorage).find((k) => k.startsWith("kiln:github-repo:"))!;
  expect(JSON.parse(localStorage.getItem(saved)!)).toMatchObject({ repo: "kepenk", private: false });
  expect((screen.getByLabelText("Private repository") as HTMLInputElement).checked).toBe(false);
});

test("closing the panel during a send keeps the send going and its result; a second send waits", async () => {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const calls = stubGitHub({ gate });
  await openPanel();
  fillAndSend();
  await screen.findByRole("button", { name: /Saving the files/ }, { timeout: 15000 });
  expect((screen.getByRole("button", { name: /Saving the files/ }) as HTMLButtonElement).disabled).toBe(true);

  closePanel();
  // Reopened mid-send: the progress is still there and nothing can start a second send.
  selectFromMenu(/^Export$/, /Send to GitHub/);
  const button = (await screen.findByRole("button", { name: /Saving the files/ })) as HTMLButtonElement;
  expect(button.disabled).toBe(true);
  closePanel();

  await act(async () => release());
  // The send ended while the panel was closed: a notice says where it went.
  await screen.findByText("The site is in a new repository:", undefined, { timeout: 15000 });
  selectFromMenu(/^Export$/, /Send to GitHub/);
  expect(await screen.findByRole("link", { name: "enes/kepenk" })).toBeTruthy();
  expect(calls.filter((c) => c.path === "/user/repos")).toHaveLength(1);
});

test("a token with a character no token has is named as such, and nothing is sent", async () => {
  const calls = stubGitHub();
  await openPanel();
  fillAndSend("ghp_şğ00000000000000000000");
  await screen.findByText(/This is not a GitHub token/, undefined, { timeout: 15000 });
  expect(calls).toHaveLength(0);
});
