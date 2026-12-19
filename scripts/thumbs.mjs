#!/usr/bin/env node
/**
 * Block thumbnails — public/thumbs/<Block>.webp (320x200).
 *
 * No screenshots by hand: `npm run thumbs` produces all blocks again. When
 * a new block is added, running this command is the only thing to do.
 *
 * NO DEPENDENCIES. The division of work:
 *   · app/thumb/[type] renders the block isolated in a fixed 1024x640 frame
 *   · Chrome --headless --screenshot writes the frame as webp
 *   · Chrome again scales it down to 320x200 with a canvas (see below)
 *
 * Why two passes? Chrome's device scale does not go below 0.5, so a 320
 * image cannot be taken directly from a 1024-wide canvas. Dropping the
 * window to 320 is no fix either: media queries look at the viewport, and
 * the block would come out in its mobile layout, not the desktop one. So
 * the shot is taken at 1024 and scaled down on a canvas in a second Chrome
 * pass.
 *
 * Usage:
 *   node scripts/thumbs.mjs                 # starts its own production server
 *   node scripts/thumbs.mjs --url=...       # a running PRODUCTION server
 *   CHROME_PATH=/path/chrome node scripts/thumbs.mjs
 */
import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = join(ROOT, "public", "thumbs");

/** Thumbnail size. The same aspect ratio as the app/thumb/[type] frame. */
const W = 320;
const H = 200;
/**
 * Shot size — the frame's CSS size.
 *
 * 1024, not 1280: Tailwind's widest breakpoint is lg (min-width:1024px)
 * and the blocks don't use xl, so the layout stays the same. The narrower
 * shot raises the scale from 0.25 to 0.3125 — content is 25% larger in the
 * thumbnail.
 */
const FRAME_W = 1024;
const FRAME_H = 640;

/**
 * Per-block shot: a small item was unreadable in a wide shot; narrowing
 * the shot enlarges the scale (320/400 = 0.8, 320/1024 = 0.31).
 *
 * The menu blocks are not here: all three open the menu at the lg (1024)
 * breakpoint, and in a narrower shot they would drop to hamburger mode and
 * look the same. A short shot also turned the thumbnail into a thin strip;
 * app/thumb puts a page skeleton under them and the shot stays full size.
 */
const FRAMES = {
  // A small button fixed to the corner of the screen.
  WhatsApp: { w: 400, h: 250 },
  // A single-line language switch; app/thumb enlarges it separately.
  LanguageSwitch: { w: 480, h: 300 },
};
const frame = (type) => FRAMES[type] ?? { w: FRAME_W, h: FRAME_H };
const QUALITY = 0.82;
/** The shot's background — the app/thumb route pins the "Plain" preset. */
const BG = "#ffffff";

const arg = (name) =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=").slice(1).join("=");

/* ---------------------------------------------------------------- Chrome */

const CHROME_CANDIDATES = {
  darwin: [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  ],
  linux: [
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ],
  win32: [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  ],
};

function findChrome() {
  const fromEnv = process.env.CHROME_PATH;
  if (fromEnv) {
    if (!existsSync(fromEnv)) {
      throw new Error(`the file CHROME_PATH points to does not exist: ${fromEnv}`);
    }
    return fromEnv;
  }
  const found = (CHROME_CANDIDATES[process.platform] ?? []).find((p) => existsSync(p));
  if (found) return found;
  throw new Error(
    "Chrome not found. Thumbnails need a browser engine (the system Chrome is\n" +
      "used to avoid adding a new npm package).\n" +
      "You can give the path of an installed Chrome/Chromium/Edge like this:\n" +
      "  CHROME_PATH=/yol/chrome npm run thumbs",
  );
}

/**
 * Runs Chrome. It NEVER touches the user's own profile.
 *
 * The watchdog is required: when --user-data-dir is given, Chrome does not
 * exit by itself after finishing (after writing the screenshot, printing
 * the DOM); it hangs indefinitely. Rather than give up the isolation, we
 * tell when the work is done ourselves and end the process.
 */
function chrome(bin, args, { profileDir, outFile, untilStdout, timeoutMs = 60_000 }) {
  return new Promise((resolve, reject) => {
    const p = spawn(
      bin,
      [
        "--headless",
        "--disable-gpu",
        "--hide-scrollbars",
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-extensions",
        `--user-data-dir=${profileDir}`,
        ...args,
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    );

    let out = "";
    let err = "";
    let done = false;
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));

    const close = (fn) => {
      if (done) return;
      done = true;
      clearInterval(heartbeat);
      clearTimeout(hours);
      p.kill("SIGKILL");
      fn();
    };

    let prevSize = -1;
    const heartbeat = setInterval(() => {
      if (untilStdout && out.includes(untilStdout)) return close(() => resolve(out));
      if (!outFile) return;
      if (!existsSync(outFile)) return;
      // If the size is the same in two measurements, writing has finished.
      const size = statSync(outFile).size;
      if (size > 0 && size === prevSize) return close(() => resolve(out));
      prevSize = size;
    }, 200);

    const hours = setTimeout(
      () => close(() => reject(new Error(`Chrome did not finish within ${timeoutMs} ms`))),
      timeoutMs,
    );

    p.on("error", (e) => close(() => reject(e)));
    p.on("close", (code) =>
      close(() =>
        code === 0 || done
          ? resolve(out)
          : reject(new Error(`Chrome ${code}: ${err.slice(-400)}`)),
      ),
    );
  });
}

/* ---------------------------------------------------------------- sunucu */

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function waitFor(url, ms) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {
      // the server is not up yet
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`the server did not answer within ${ms} ms: ${url}`);
}

/**
 * A production server — NOT dev.
 *
 * It does not work with `next dev`: the HMR connection never closes, so
 * Chrome's --virtual-time-budget clock does not advance ("a network
 * request is pending") and the screenshot hangs forever. A production
 * server has no such connection; besides, the thumbnails should show the
 * production output the user will see anyway.
 */
/** The latest change time of the sources that affect thumbnails. */
function newestSource() {
  let newest = 0;
  const walk = (folder) => {
    if (!existsSync(folder)) return;
    for (const name of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, name.name);
      if (name.isDirectory()) walk(path);
      else newest = Math.max(newest, statSync(path).mtimeMs);
    }
  };
  for (const k of ["app", "blocks", "lib", "data", "public/demo"]) walk(join(ROOT, k));
  return newest;
}

async function startProdServer(probePath) {
  // .bin/next is .cmd on Windows; Node does not run it without a shell. The
  // package's own script, called with Node, is the same everywhere.
  const bin = join(ROOT, "node_modules", "next", "dist", "bin", "next");
  if (!existsSync(bin)) throw new Error("next not found — run `npm install` first");

  /*
    If a build exists but is older than the source, it is built again. It
    used to look only at whether one existed: after blocks and demos
    changed, thumbnails were silently produced from old code.
  */
  const buildIdPath = join(ROOT, ".next", "BUILD_ID");
  const old = existsSync(buildIdPath) && newestSource() > statSync(buildIdPath).mtimeMs;
  if (!existsSync(buildIdPath) || old) {
    console.log(
      old
        ? "[thumbs] the production build is older than the source, running `next build`…"
        : "[thumbs] no production build, running `next build`…",
    );
    await new Promise((resolve, reject) => {
      const b = spawn(process.execPath, [bin, "build"], { cwd: ROOT, stdio: "inherit" });
      b.on("error", reject);
      b.on("close", (c) => (c === 0 ? resolve() : reject(new Error("next build failed"))));
    });
  }

  const port = await freePort();
  const proc = spawn(process.execPath, [bin, "start", "-p", String(port)], {
    cwd: ROOT,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
  });
  let log = "";
  proc.stdout.on("data", (d) => (log += d));
  proc.stderr.on("data", (d) => (log += d));

  const base = `http://127.0.0.1:${port}`;
  try {
    await waitFor(base + probePath, 60_000);
  } catch (err) {
    proc.kill("SIGKILL");
    throw new Error(`${err.message}\n--- next start output ---\n${log.slice(-1200)}`);
  }
  return { base, stop: () => proc.kill("SIGKILL") };
}

/* ------------------------------------------------------------ downscaler */

/**
 * Scales the 1280x800 webps down to 320x200 in a single Chrome pass.
 *
 * The way to get the result back is --dump-dom: the page writes the data
 * URIs into the DOM, and we read them from the printed HTML. Sending
 * commands to Chrome would need WebSocket, and Node 20 has no built-in
 * WebSocket — hence the one-way channel.
 */
async function downscale(bin, profileDir, workDir, names) {
  const page = `<!doctype html><meta charset="utf-8"><body><div id="out"></div>
<script>
const NAMES = ${JSON.stringify(names)};
const W = ${W}, H = ${H}, Q = ${QUALITY}, BG = "${BG}";
(async () => {
  const result = {};
  for (const name of NAMES) {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error("could not read: " + name));
      img.src = "./" + name + ".webp";
    });
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    // The shots no longer share one aspect ratio (headers are short). We fit by
    // width and fill the remaining space with the page background; stretching
    // would distort the block.
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);
    const k = W / img.width;
    const dh = Math.round(img.height * k);
    ctx.drawImage(img, 0, Math.round((H - dh) / 2), W, dh);
    result[name] = c.toDataURL("image/webp", Q);
  }
  document.getElementById("out").textContent = JSON.stringify(result);
})().catch((e) => {
  document.getElementById("out").textContent = "ERROR:" + e.message;
});
</script></body>`;

  const pagePath = join(workDir, "downscale.html");
  writeFileSync(pagePath, page);

  const dom = await chrome(
    bin,
    [
      "--allow-file-access-from-files",
      "--virtual-time-budget=30000",
      "--dump-dom",
      `file://${pagePath}`,
    ],
    { profileDir, untilStdout: "</html>", timeoutMs: 120_000 },
  );

  const m = dom.match(/<div id="out">([\s\S]*?)<\/div>/);
  if (!m) throw new Error("the downscale page produced no result");
  if (m[1].startsWith("ERROR:")) throw new Error(`downscale: ${m[1].slice(6)}`);

  const map = JSON.parse(m[1]);
  return Object.fromEntries(
    Object.entries(map).map(([name, dataUri]) => [
      name,
      Buffer.from(dataUri.split(",", 2)[1], "base64"),
    ]),
  );
}

/* ------------------------------------------------------------------ main */

async function main() {
  const bin = findChrome();

  // We read the block list from the registry, not the app: a single source.
  const registry = readFileSync(join(ROOT, "blocks", "index.ts"), "utf8");
  const body = registry.match(/export const blocks[^{]*\{([\s\S]*?)\n\};/);
  if (!body) throw new Error("could not read the registry in blocks/index.ts");
  const types = body[1]
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!types.length) throw new Error("no blocks in the registry");

  const reuse = arg("url");
  const server = reuse
    ? { base: reuse.replace(/\/$/, ""), stop: () => {} }
    : await startProdServer(`/thumb/${types[0]}`);
  if (reuse) await waitFor(`${server.base}/thumb/${types[0]}`, 30_000);

  const workDir = mkdtempSync(join(tmpdir(), "kiln-thumbs-"));
  const profileDir = join(workDir, "profil");

  try {
    console.log(`[thumbs] ${types.length} blocks · ${server.base}`);

    for (const type of types) {
      const url = `${server.base}/thumb/${type}`;
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(
          `${type}: /thumb/${type} returned ${res.status} — this block may not appear ` +
            `in any demo (lib/thumb-samples.ts picks the sample from the demos)`,
        );
      }
      const target = join(workDir, `${type}.webp`);
      const k = frame(type);
      await chrome(
        bin,
        [`--window-size=${k.w},${k.h}`, `--screenshot=${target}`, `${url}?w=${k.w}&h=${k.h}`],
        { profileDir, outFile: target, timeoutMs: 60_000 },
      );
      if (!existsSync(target)) throw new Error(`${type}: the screenshot was not written`);
      process.stdout.write(`  · ${type}\n`);
    }

    const lower = await downscale(bin, profileDir, workDir, types);

    mkdirSync(OUT_DIR, { recursive: true });
    let total = 0;
    for (const type of types) {
      const buf = lower[type];
      if (!buf) throw new Error(`${type}: no downscaled image came back`);
      writeFileSync(join(OUT_DIR, `${type}.webp`), buf);
      total += buf.length;
    }

    console.log(
      `[thumbs] ${types.length} thumbnails · ${W}x${H} · ` +
        `${(total / 1024).toFixed(1)} KB · public/thumbs/`,
    );
  } finally {
    server.stop();
    rmSync(workDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(`[thumbs] ${err.message}`);
  process.exit(1);
});
