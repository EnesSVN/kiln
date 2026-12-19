#!/usr/bin/env node
/**
 * Blok küçük resimleri — public/thumbs/<Blok>.webp (320x200).
 *
 * Elle ekran görüntüsü alınmaz: `npm run thumbs` tüm blokları yeniden üretir.
 * Yeni bir blok eklendiğinde tek yapılacak iş bu komutu çalıştırmak.
 *
 * BAĞIMLILIK YOK. İş bölümü:
 *   · app/thumb/[type] bloğu 1024x640'lık sabit bir çerçevede izole render eder
 *   · Chrome --headless --screenshot çerçeveyi webp olarak yazar
 *   · yine Chrome, canvas ile 320x200'e indirger (aşağıya bakın)
 *
 * Neden iki geçiş? Chrome'un cihaz ölçeği 0.5'in altına inmiyor, yani
 * 1024 genişlikte bir tuvalden doğrudan 320'lik bir görüntü alınamıyor.
 * Pencereyi 320'ye düşürmek de çözüm değil: medya sorguları viewport'a
 * bakıyor, blok masaüstü değil mobil düzeniyle çıkardı. Bu yüzden kadraj
 * 1024'te alınıp ikinci bir Chrome geçişinde canvas'ta küçültülüyor.
 *
 * Kullanım:
 *   node scripts/thumbs.mjs                 # kendi üretim sunucusunu başlatır
 *   node scripts/thumbs.mjs --url=...       # ayakta bir ÜRETİM sunucusu
 *   CHROME_PATH=/yol/chrome node scripts/thumbs.mjs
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

/** Küçük resim ölçüsü. app/thumb/[type] çerçevesiyle aynı en boy oranı. */
const W = 320;
const H = 200;
/**
 * Kadraj ölçüsü — çerçevenin CSS boyutu.
 *
 * 1280 değil 1024: Tailwind'in en geniş kırılımı lg (min-width:1024px) ve
 * bloklar xl kullanmıyor, yani düzen aynı kalıyor. Dar kadraj ölçek oranını
 * 0.25'ten 0.3125'e çıkarıyor — küçük resimde içerik %25 daha büyük.
 */
const FRAME_W = 1024;
const FRAME_H = 640;

/**
 * Blok bazlı kadraj: küçük bir öğe geniş kadrajda okunmuyordu, kadrajı
 * daraltmak ölçeği büyütüyor (320/400 = 0.8, 320/1024 = 0.31).
 *
 * Menü blokları burada değil: üçü de menüyü lg (1024) kırılımında açıyor,
 * daha dar kadrajda hamburger moduna düşüp aynı görünürlerdi. Kısa kadraj
 * da küçük resmi ince bir şeride çeviriyordu; app/thumb altlarına sayfa
 * iskeleti koyuyor, kadraj tam boy kalıyor.
 */
const FRAMES = {
  // Ekranın köşesine sabit küçük bir düğme.
  WhatsApp: { w: 400, h: 250 },
  // Tek satırlık dil seçici; app/thumb onu ayrıca büyütüyor.
  LanguageSwitch: { w: 480, h: 300 },
};
const frame = (type) => FRAMES[type] ?? { w: FRAME_W, h: FRAME_H };
const QUALITY = 0.82;
/** Kadraj arka planı — app/thumb rotası "Sade" presetini sabitliyor. */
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
      throw new Error(`CHROME_PATH gösterdiği dosya yok: ${fromEnv}`);
    }
    return fromEnv;
  }
  const found = (CHROME_CANDIDATES[process.platform] ?? []).find((p) => existsSync(p));
  if (found) return found;
  throw new Error(
    "Chrome bulunamadı. Küçük resimler bir tarayıcı motoru istiyor (yeni npm\n" +
      "paketi eklememek için sistemdeki Chrome kullanılıyor).\n" +
      "Kurulu bir Chrome/Chromium/Edge yolunu şöyle verebilirsiniz:\n" +
      "  CHROME_PATH=/yol/chrome npm run thumbs",
  );
}

/**
 * Chrome'u çalıştırır. Kullanıcının kendi profiline ASLA dokunmaz.
 *
 * Bekçi şart: --user-data-dir verildiğinde Chrome işi bitirdikten sonra
 * (ekran görüntüsünü yazdıktan, DOM'u bastıktan sonra) kendiliğinden
 * çıkmıyor, süresiz asılı kalıyor. İzolasyondan vazgeçmek yerine işin
 * bittiğini kendimiz anlayıp süreci sonlandırıyoruz.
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
      // Boyut iki ölçümde aynıysa yazma bitmiştir.
      const size = statSync(outFile).size;
      if (size > 0 && size === prevSize) return close(() => resolve(out));
      prevSize = size;
    }, 200);

    const hours = setTimeout(
      () => close(() => reject(new Error(`Chrome ${timeoutMs} ms içinde bitirmedi`))),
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
      // sunucu henüz ayakta değil
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`sunucu ${ms} ms içinde yanıt vermedi: ${url}`);
}

/**
 * Üretim sunucusu — dev DEĞİL.
 *
 * `next dev` ile çalışmıyor: HMR bağlantısı hiç kapanmadığı için Chrome'un
 * --virtual-time-budget saati "bekleyen ağ isteği var" diye ilerlemiyor ve
 * ekran görüntüsü sonsuza kadar asılı kalıyor. Üretim sunucusunda böyle bir
 * bağlantı yok; ayrıca küçük resimler zaten kullanıcının göreceği üretim
 * çıktısını göstermeli.
 */
/** Küçük resmi etkileyen kaynakların en yeni değişiklik zamanı. */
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
  // .bin/next Windows'ta .cmd; Node kabuksuz çalıştırmıyor. Paketin kendi
  // betiği Node ile çağrılınca her yerde aynı.
  const bin = join(ROOT, "node_modules", "next", "dist", "bin", "next");
  if (!existsSync(bin)) throw new Error("next bulunamadı — önce `npm install`");

  /*
    Derleme varsa ama kaynaktan eskiyse yeniden derleniyor. Eskiden yalnızca
    varlığına bakılıyordu: bloklar ve demolar değiştikten sonra küçük resimler
    sessizce eski koddan üretiliyordu.
  */
  const buildIdPath = join(ROOT, ".next", "BUILD_ID");
  const old = existsSync(buildIdPath) && newestSource() > statSync(buildIdPath).mtimeMs;
  if (!existsSync(buildIdPath) || old) {
    console.log(
      old
        ? "[thumbs] üretim derlemesi kaynaktan eski, `next build` çalıştırılıyor…"
        : "[thumbs] üretim derlemesi yok, `next build` çalıştırılıyor…",
    );
    await new Promise((resolve, reject) => {
      const b = spawn(process.execPath, [bin, "build"], { cwd: ROOT, stdio: "inherit" });
      b.on("error", reject);
      b.on("close", (c) => (c === 0 ? resolve() : reject(new Error("next build başarısız"))));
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
    throw new Error(`${err.message}\n--- next start çıktısı ---\n${log.slice(-1200)}`);
  }
  return { base, stop: () => proc.kill("SIGKILL") };
}

/* ------------------------------------------------------------ küçültücü */

/**
 * 1280x800 webp'leri tek Chrome geçişinde 320x200'e indirger.
 *
 * Sonucu geri almanın yolu --dump-dom: sayfa data URI'leri DOM'a yazıyor,
 * biz de basılan HTML'den okuyoruz. Chrome'a komut göndermek WebSocket
 * isterdi, Node 20'de yerleşik WebSocket yok — bu yüzden tek yönlü kanal.
 */
async function downscale(bin, profileDir, workDir, names) {
  const page = `<!doctype html><meta charset="utf-8"><body><div id="out"></div>
<script>
const NAMES = ${JSON.stringify(names)};
const W = ${W}, H = ${H}, Q = ${QUALITY}, BG = "${BG}";
(async () => {
  const sonuc = {};
  for (const ad of NAMES) {
    const img = new Image();
    await new Promise((ok, hata) => {
      img.onload = ok;
      img.onerror = () => hata(new Error("okunamadı: " + ad));
      img.src = "./" + ad + ".webp";
    });
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    // Kadrajlar artık aynı en boy oranında değil (başlıklar kısa). Genişliğe
    // göre sığdırıp kalan yeri sayfa arka planıyla dolduruyoruz; esnetmek
    // bloğu çarpıtırdı.
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);
    const k = W / img.width;
    const dh = Math.round(img.height * k);
    ctx.drawImage(img, 0, Math.round((H - dh) / 2), W, dh);
    sonuc[ad] = c.toDataURL("image/webp", Q);
  }
  document.getElementById("out").textContent = JSON.stringify(sonuc);
})().catch((e) => {
  document.getElementById("out").textContent = "HATA:" + e.message;
});
</script></body>`;

  const pagePath = join(workDir, "kucult.html");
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
  if (!m) throw new Error("küçültme sayfası sonuç üretmedi");
  if (m[1].startsWith("HATA:")) throw new Error(`küçültme: ${m[1].slice(5)}`);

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

  // Blok listesini uygulamadan değil, kayıt defterinden okuyoruz: tek kaynak.
  const registry = readFileSync(join(ROOT, "blocks", "index.ts"), "utf8");
  const body = registry.match(/export const blocks[^{]*\{([\s\S]*?)\n\};/);
  if (!body) throw new Error("blocks/index.ts içindeki kayıt defteri okunamadı");
  const types = body[1]
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!types.length) throw new Error("kayıt defterinde blok yok");

  const reuse = arg("url");
  const server = reuse
    ? { base: reuse.replace(/\/$/, ""), stop: () => {} }
    : await startProdServer(`/thumb/${types[0]}`);
  if (reuse) await waitFor(`${server.base}/thumb/${types[0]}`, 30_000);

  const workDir = mkdtempSync(join(tmpdir(), "kiln-thumbs-"));
  const profileDir = join(workDir, "profil");

  try {
    console.log(`[thumbs] ${types.length} blok · ${server.base}`);

    for (const type of types) {
      const url = `${server.base}/thumb/${type}`;
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(
          `${type}: /thumb/${type} ${res.status} döndü — bu blok hiçbir demoda ` +
            `geçmiyor olabilir (lib/thumb-samples.ts örneği demolardan seçiyor)`,
        );
      }
      const target = join(workDir, `${type}.webp`);
      const k = frame(type);
      await chrome(
        bin,
        [`--window-size=${k.w},${k.h}`, `--screenshot=${target}`, `${url}?w=${k.w}&h=${k.h}`],
        { profileDir, outFile: target, timeoutMs: 60_000 },
      );
      if (!existsSync(target)) throw new Error(`${type}: ekran görüntüsü yazılmadı`);
      process.stdout.write(`  · ${type}\n`);
    }

    const lower = await downscale(bin, profileDir, workDir, types);

    mkdirSync(OUT_DIR, { recursive: true });
    let total = 0;
    for (const type of types) {
      const buf = lower[type];
      if (!buf) throw new Error(`${type}: küçültülmüş görsel dönmedi`);
      writeFileSync(join(OUT_DIR, `${type}.webp`), buf);
      total += buf.length;
    }

    console.log(
      `[thumbs] ${types.length} küçük resim · ${W}x${H} · ` +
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
