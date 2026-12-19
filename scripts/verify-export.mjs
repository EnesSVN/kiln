#!/usr/bin/env node
/**
 * Projenin iddiasını koruyan test.
 *
 *   zip üret -> geçici klasöre aç -> npm i -> npm run build
 *
 * Build hata VEYA uyarı verirse çıkış kodu 1. Bu test yeşil kaldığı sürece
 * "indirdiğin repo gerçekten çalışıyor" cümlesi ayakta.
 *
 * Kullanım:
 *   node scripts/verify-export.mjs [site.json] [--keep] [--astro]
 *
 * --astro: aynı siteyi Astro projesi olarak üretip derler. Bu ortamda
 * Google Fonts'a ulaşılamıyorsa KILN_VERIFY_FONTLAR=atla fontların
 * indirilmesini denetimden çıkarır (CI'da kullanılmaz).
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const args = process.argv.slice(2);
const keep = args.includes("--keep");
const astro = args.includes("--astro");
const options = { target: astro ? "astro" : "next" };
const skipFonts = astro && process.env.KILN_VERIFY_FONTLAR === "atla";
const sitePath = args.find((a) => !a.startsWith("--")) ?? "data/demos/kepenk.json";

const fail = [];
const step = (msg) => console.log(`\n\x1b[1m▸ ${msg}\x1b[0m`);
const ok = (msg) => console.log(`  \x1b[32m✓\x1b[0m ${msg}`);
const bad = (msg) => {
  console.log(`  \x1b[31m✗\x1b[0m ${msg}`);
  fail.push(msg);
};

/**
 * Özet ve çıkış. Build düşerse burada erken bitiliyor: derlenmemiş sitenin
 * HTML denetimleri yalnızca yüzlerce "bulunamadı" satırı üretirdi.
 */
function finish() {
  if (keep) console.log(`\nGeçici klasör bırakıldı: ${app}`);
  else rmSync(work, { recursive: true, force: true });
  console.log("");
  if (fail.length) {
    console.log(`\x1b[31m\x1b[1mBAŞARISIZ — ${fail.length} sorun\x1b[0m`);
    fail.forEach((m) => console.log(`  · ${m.split("\n")[0]}`));
    process.exit(1);
  }
  console.log("\x1b[32m\x1b[1mHEPSİ GEÇTİ\x1b[0m");
  process.exit(0);
}

/** Üretilen dosyayı okur; yoksa yığın izi yerine denetim hatası. */
function readFileText(path) {
  try {
    return readFileSync(join(app, path), "utf8");
  } catch {
    bad(`${path} okunamadı`);
    return null;
  }
}

/** Mutlak adresin yolu; adres mutlak değilse ya da bozuksa null. */
function urlPathname(path) {
  try {
    return new URL(path).pathname;
  } catch {
    return null;
  }
}

/**
 * Windows'ta npm bir .cmd dosyası; Node kabuksuz .cmd çalıştırmıyor.
 * `npm run` ile başlatıldıysak npm'in kendi betiği Node ile çağrılıyor,
 * değilse Windows'ta kabuk açılıyor (argümanlarda boşluk yok).
 */
function npm(args, cwd) {
  const npmScript = process.env.npm_execpath;
  if (npmScript && /\.c?js$/.test(npmScript)) return run(process.execPath, [npmScript, ...args], cwd);
  return run("npm", args, cwd, process.platform === "win32");
}

function run(cmd, cmdArgs, cwd, shell = false) {
  return execFileSync(cmd, cmdArgs, {
    cwd,
    shell,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0", CI: "1" },
    maxBuffer: 32 * 1024 * 1024,
  });
}

// ---------------------------------------------------------------------------

step("Paket tazeleniyor (bundle.mjs)");
run(process.execPath, ["scripts/bundle.mjs"], ROOT);
ok("generated/ güncel");

const { buildProjectFiles, buildZip, collectLocalAssets, externalizeImages } =
  await import("../lib/export-core.mjs");
const {
  translationPeer,
  isLangHomePage,
  langLinks,
  secondLang,
  isInSecondLang,
  pageDescription,
  pageTitle,
  pageLang,
  pageImage,
  pagePath,
  migrateToPages,
  allNodes,
} = await import("../lib/pages-core.mjs");
const bundle = await import("../generated/files.mjs");
const { customBlocks, customBlockFile } = await import("../lib/custom-block-core.mjs");
const { isCatalogKey } = await import("../lib/font-catalog.mjs");

/** Yazı metninin ilk dolu satırı, işaretleri (##, -, >, **, [](…)) atılmış. */
function stripMarks(text) {
  const line = text.split("\n").map((x) => x.trim()).find(Boolean) ?? "";
  return line
    .replace(/^(#{2,3}|[-*]|\d+[.)]|>)\s+/, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\*\*?/g, "");
}

// Mutlak yol da kabul edilmeli: CI dışında elle bir site.json denemek yaygın.
const resolvedSite = isAbsolute(sitePath) ? sitePath : join(ROOT, sitePath);
// Tek sayfalık eski (1. sürüm) dosyalar da denenebilsin: editörün okuduğu
// biçime çevriliyor. Export aynısını kendisi de yapıyor.
const site = migrateToPages(JSON.parse(readFileSync(resolvedSite, "utf8")));
const multiPage = site.pages.length > 1;

/*
  İki dilli site: ikinci dilin sayfaları "en", "en/about" adreslerinde. Her
  dilin kendi ana sayfası var; [slug] rotası o dilde ana sayfa dışında sayfa
  varsa yazılıyor. Next'te her dil kendi rota grubunda ("(site)", "(en)"),
  ortak kabuk app/kok.tsx'te.
*/
const second = secondLang(site.meta);
const primaryCount = site.pages.filter((p) => !isInSecondLang(p.slug, second)).length;
const secondCount = site.pages.length - primaryCount;
const nextGroup = second ? "app/(site)/" : "app/";

/**
 * JSON-LD kaçış tuzağı. İşletme adı yalnızca JSON-LD'de basılıyor; sonuna
 * script kapanışı eklenip derlenen HTML'de script'in bozulmadığına bakılır
 * (bkz. "JSON-LD" adımı). Kaçış yoksa ikinci <script> sayfada çalışır.
 */
const LD_TRAP = "</script><script>window.__kilnLd=1</script>";
const expectsLd = Boolean(site.meta?.business?.name);
if (expectsLd) site.meta.business.name += ` ${LD_TRAP}`;
// --- Tarayıcı yolu Node yoluyla aynı paketi mi kullanıyor? -----------------

step("tarayıcı export yolu");
{
  /**
   * Bu betik paketi bütün import ediyor; tarayıcı ise lib/export.ts'in
   * verdiği nesneyi kullanıyor. İkisi ayrılırsa CI yeşil kalırken indirilen
   * proje bozuk çıkıyor — bir kez oldu: PUBLIC_ASSETS ve BLOCK_DEPS eksikti,
   * varsayılan görseller 404 verdi, Carousel'li projeler derlenmedi.
   */
  const sourceText = readFileSync(join(ROOT, "lib", "export.ts"), "utf8");
  const moduleKeys = Object.keys(bundle).filter((k) => k !== "default");
  const ns = /import\s+\*\s+as\s+(\w+)\s+from\s+["']@\/generated\/files["']/.exec(sourceText);
  const literal = /const\s+bundle\s*=\s*\{([^}]*)\}/.exec(sourceText);

  if (ns) {
    const name = ns[1];
    if (new RegExp(`buildZip\\(\\s*site\\s*,\\s*${name}\\s*,`).test(sourceText)) {
      ok(`tarayıcı paketi bütün geçiyor (import * as ${name}) — ${moduleKeys.length} anahtar`);
    } else {
      bad(`lib/export.ts namespace import ediyor ama buildZip'e ${name} verilmiyor`);
    }
  } else if (literal) {
    const given = literal[1].split(",").map((t) => t.split(":")[0].trim()).filter(Boolean);
    const missing = moduleKeys.filter((k) => !given.includes(k));
    if (missing.length) {
      bad(
        "lib/export.ts paketi EKSİK kuruyor — tarayıcıdan inen zip Node'unkinden farklı. " +
          `Eksik: ${missing.join(", ")}`,
      );
    } else {
      ok("tarayıcı paketi tüm anahtarları taşıyor");
    }
  } else {
    bad("lib/export.ts içinde paket bulunamadı — export yolu değişmiş olabilir");
  }
}

step(`Zip üretiliyor — ${sitePath}${astro ? " (Astro)" : ""}`);
const zip = buildZip(site, bundle, JSZip, options);
const buffer = await zip.generateAsync({ type: "nodebuffer" });
ok(`zip ${(buffer.length / 1024).toFixed(1)} KB`);

const work = mkdtempSync(join(tmpdir(), "kiln-verify-"));
const app = join(work, "site");
mkdirSync(app, { recursive: true });

step("Zip açılıyor");
const loaded = await JSZip.loadAsync(buffer);
const written = [];
for (const [path, entry] of Object.entries(loaded.files)) {
  if (entry.dir) continue;
  const dest = join(app, path);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, await entry.async("nodebuffer"));
  written.push(path);
}
ok(`${written.length} dosya açıldı: ${work}`);

// --- İçerik kontrolleri ----------------------------------------------------

step("Çıktı içeriği denetleniyor");

const pkg = JSON.parse(readFileSync(join(app, "package.json"), "utf8"));
const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };
const banned = ["zod", "jszip", "@puckeditor/core", "@measured/puck", ...(astro ? ["next"] : [])];
const leaked = banned.filter((d) => d in allDeps);
if (leaked.length) bad(`çıktı package.json'a sızmış: ${leaked.join(", ")}`);
else ok(`studio bağımlılığı yok (${banned.join(", ")} aranmadı bulunamadı)`);
console.log(`    dependencies    : ${Object.keys(pkg.dependencies).join(", ")}`);
console.log(`    devDependencies : ${Object.keys(pkg.devDependencies).join(", ")}`);

const usedTypes = [...new Set(allNodes(site).map((n) => n.type))];

// Kullanılmayan blokların npm bağımlılıkları çıktıya SIZMAMALI.
// (ör. Carousel yoksa embla-carousel-react package.json'da olmamalı)
const getUsed = new Set();
for (const t of usedTypes) {
  for (const pkg of Object.keys(bundle.BLOCK_DEPS?.[t] ?? {})) getUsed.add(pkg);
}
const unused = new Set();
for (const [type, deps] of Object.entries(bundle.BLOCK_DEPS ?? {})) {
  if (usedTypes.includes(type)) continue;
  for (const pkg of Object.keys(deps)) if (!getUsed.has(pkg)) unused.add(pkg);
}
const leakedBlockDeps = [...unused].filter((pkg) => pkg in allDeps);
if (leakedBlockDeps.length) {
  bad(`kullanılmayan blok bağımlılığı çıktıya sızmış: ${leakedBlockDeps.join(", ")}`);
} else if (unused.size) {
  ok(`kullanılmayan blok bağımlılığı sızmamış (${[...unused].join(", ")})`);
}
for (const pkg of getUsed) {
  if (pkg in allDeps) ok(`kullanılan blok bağımlılığı var: ${pkg}`);
  else bad(`kullanılan blok bağımlılığı EKSİK: ${pkg}`);
}
const shippedBlocks = written.filter(
  (p) => p.startsWith("blocks/") && p !== "blocks/index.ts",
);
// Kendi blokları: kullanılsın kullanılmasın hepsi blocks/Custom/ altında.
const custom = customBlocks(site);
const expected = [
  ...usedTypes.filter((t) => bundle.BLOCK_FILES[t]).map((t) => bundle.BLOCK_FILES[t]),
  ...[...custom.keys()].map(customBlockFile),
].sort();
if (JSON.stringify(shippedBlocks.sort()) !== JSON.stringify(expected)) {
  bad(`blok dosyaları beklenenle uyuşmuyor:\n      var: ${shippedBlocks}\n      olmalı: ${expected}`);
} else {
  ok(`sadece kullanılan bloklar var (${usedTypes.join(", ")})`);
}
if (custom.size) {
  const corrupt = [...custom].filter(([name, sourceText]) => readFileSync(join(app, customBlockFile(name)), "utf8") !== sourceText);
  if (corrupt.length) bad(`kendi bloğu kaynağından farklı yazılmış: ${corrupt.map(([name]) => name).join(", ")}`);
  else ok(`kendi blokları kaynağın aynısı: ${[...custom.keys()].join(", ")}`);
  const sj = JSON.parse(readFileSync(join(app, "content/site.json"), "utf8"));
  if ("custom" in sj) bad("content/site.json kendi bloklarının kaynağını taşıyor (dosyalarda olmalı)");
  else ok("content/site.json'da kaynak kopyası yok");
}

// Studio'ya ait hiçbir dosya çıktıya girmemeli.
const STUDIO_ONLY = [
  /^puck\//,
  /^generated\//,
  /^scripts\//,
  /^data\//,
  /lib\/schema\.ts$/,
  /lib\/storage\.ts$/,
  /lib\/export/,
  /lib\/tokens/,
  /\.tpl$/,
];
const strays = written.filter((p) => STUDIO_ONLY.some((re) => re.test(p)));
if (strays.length) strays.forEach((f) => bad(`çıktıya sızan studio dosyası: ${f}`));
else ok("studio dosyası sızmamış (puck/, schema, storage, export, şablonlar)");

// lib/ tam olarak bu çıktı türünün listesi: Astro'da render.tsx yok.
{
  const expectedLib = [...(astro ? bundle.SHIPPED_LIB_ASTRO : bundle.SHIPPED_LIB)].sort();
  const libFiles = written.filter((p) => p.startsWith("lib/")).sort();
  if (JSON.stringify(libFiles) !== JSON.stringify(expectedLib)) {
    bad(`lib/ dosyaları beklenenle uyuşmuyor:\n      var: ${libFiles}\n      olmalı: ${expectedLib}`);
  } else ok(`lib/ ${libFiles.length} dosya, fazlası yok`);
}

// Sitenin işaret ettiği yerel görseller zip'e girmiş mi?
// Girmezse site hatasız derlenir ama görseller 404 verir — sessiz bozulma.
// Denetim DIŞA AKTARILMIŞ site üzerinde: studio'da yüklenen görseller
// kaynakta data URI, çıktıda /images/... yolu.
const { site: exported } = externalizeImages(site);
const localAssets = collectLocalAssets(exported);
const missingAssets = localAssets.filter((ref) => !written.includes(`public${ref}`));
if (missingAssets.length) {
  bad(`yerel görsel zip'te yok: ${missingAssets.join(", ")}`);
} else if (localAssets.length) {
  ok(`${localAssets.length} yerel görsel taşındı (${localAssets.join(", ")})`);
} else {
  ok("yerel görsel referansı yok (hepsi dış URL)");
}

// --- Meta ve kimlik dosyaları ----------------------------------------------

step("meta / ikon denetimi");

if (astro) {
  const exists = (file, description) => {
    if (written.includes(file)) ok(`${file} (${description})`);
    else bad(`${file} çıktıda yok — ${description}`);
  };
  for (const [file, description] of [
    ["astro.config.mjs", "Astro ayarı"],
    ["src/layouts/Layout.astro", "<head> ve JSON-LD"],
    ["src/components/Blocks.astro", "blokları çizen bileşen"],
    ["src/pages/index.astro", "ana sayfa"],
    ["src/pages/sitemap.xml.ts", "site haritası"],
    ["src/pages/robots.txt.ts", "robots.txt"],
    ["src/pages/manifest.webmanifest.ts", "web manifest"],
    ["src/content.ts", "tipli içerik"],
    [".env.example", "örnek ortam dosyası"],
    ["public/favicon.svg", "site ikonu"],
    ["public/apple-touch-icon.svg", "apple touch ikonu"],
    ["src/pages/404.astro", "sitenin dilinde 404 sayfası"],
  ]) {
    exists(file, description);
  }
  for (const [file, num] of [
    ["src/pages/[slug].astro", primaryCount],
    ...(second
      ? [
          [`src/pages/${second}/index.astro`, 1],
          [`src/pages/${second}/[slug].astro`, secondCount],
        ]
      : []),
  ]) {
    const needed = file.endsWith("index.astro") || num > 1;
    const present = written.includes(file);
    if (needed && !present) bad(`${num} sayfa var ama ${file} yok`);
    else if (!needed && present) bad(`tek sayfada gereksiz ${file} var`);
    else ok(needed ? `${file} var` : `tek sayfa, ${file} yok`);
  }

  const config = readFileText("astro.config.mjs") ?? "";
  if (!/SITE_URL/.test(config)) bad("astro.config.mjs yayın adresini SITE_URL'den okumuyor");
  else ok("yayın adresi .env'deki SITE_URL'den geliyor");
  const fixedFiles = ["src/pages/sitemap.xml.ts", "src/pages/robots.txt.ts", "src/content.ts"].filter((f) => {
    const content = readFileText(f);
    return content === null || /https:\/\/example\.com/.test(content);
  });
  fixedFiles.forEach((f) => bad(`${f} sabit example.com içeriyor ya da okunamadı`));
  if (!fixedFiles.length) ok("sitemap/robots/content sabit adres taşımıyor");

  // Fontlar: katalogdaki her font Astro'nun font ayarında, Türkçe harflerle.
  const catalogFonts = ["heading", "body"].filter((slot) => isCatalogKey(site.tokens?.font?.[slot]));
  const familyCount = (config.match(/provider: fontProviders\.google\(\)/g) ?? []).length;
  const latinExt = (config.match(/subsets: \["latin", "latin-ext"\]/g) ?? []).length;
  if (familyCount !== catalogFonts.length) {
    bad(`astro.config.mjs'te ${familyCount} font var, ${catalogFonts.length} bekleniyordu`);
  } else if (latinExt !== familyCount) {
    bad("bir fontun subsets'inde latin-ext yok — Türkçe harfler (ğ ş ı İ) yedek fonta düşer");
  } else ok(`${familyCount} font, hepsi latin + latin-ext`);
} else {

  const pageTsx = readFileText(`${nextGroup}page.tsx`) ?? "";
  // İki dilli sitede ortak kabuk app/kok.tsx; her grubun layout'u onu sarıyor.
  const layoutTsx = readFileText(second ? "app/kok.tsx" : "app/layout.tsx") ?? "";
  if (!/metadataBase:\s*new URL\(/.test(layoutTsx)) {
    bad("kök layout'ta metadataBase yok — göreli og:image adresleri çözülemez");
  } else {
    ok("metadataBase kök layout'ta (tüm rotalar devralıyor)");
  }
  if (!written.includes(`${nextGroup}opengraph-image.tsx`)) bad("opengraph-image.tsx çıktıda yok");
  else ok("sosyal medya kartı build'de üretiliyor");
  if (!/themeColor/.test(layoutTsx)) bad("viewport.themeColor kök layout'ta yok");
  else ok("theme-color kök layout'ta (her sayfa devralıyor)");
  if (!/pageBySlug\(""\)/.test(pageTsx)) bad(`${nextGroup}page.tsx ana sayfayı content/site.json'dan okumuyor`);

  // [slug] rotası ve sayfa kartları yalnızca dilde birden çok sayfa varken yazılmalı.
  const folders = [[nextGroup, primaryCount]];
  if (second) {
    const secondGroup = `app/(${second})/${second}/`;
    folders.push([secondGroup, secondCount]);
    for (const file of ["app/(site)/layout.tsx", `app/(${second})/layout.tsx`, `${secondGroup}page.tsx`]) {
      if (written.includes(file)) ok(`${file} (dilin kök düzeni / ana sayfası)`);
      else bad(`${file} çıktıda yok`);
    }
    for (const file of ["app/layout.tsx", "app/not-found.tsx"]) {
      if (written.includes(file)) bad(`iki dilli sitede ${file} olmamalı (kök düzen dil gruplarında)`);
    }
    const enLayout = readFileText(`app/(${second})/layout.tsx`) ?? "";
    if (!enLayout.includes(`lang=${JSON.stringify(second)}`)) bad(`app/(${second})/layout.tsx <html lang> değerini vermiyor`);
    else ok(`app/(${second})/layout.tsx <html lang="${second}">`);
  }
  for (const [folder, num] of folders) {
    for (const file of [`${folder}[slug]/page.tsx`, `${folder}[slug]/opengraph-image.tsx`]) {
      const present = written.includes(file);
      if (num > 1 && !present) bad(`${num} sayfa var ama ${file} yok`);
      else if (num <= 1 && present) bad(`tek sayfada gereksiz ${file} var`);
      else ok(num > 1 ? `${num} sayfa, ${file} var` : `tek sayfa, ${file} yok`);
    }
  }

  for (const [file, description] of [
    ["app/site-url.ts", "tek kaynak yayın adresi"],
    [".env.example", "örnek ortam dosyası"],
    ["app/manifest.ts", "web manifest"],
    ["app/icon.svg", "site ikonu"],
    ["app/apple-icon.tsx", "apple touch ikonu (PNG)"],
    [second ? "app/global-not-found.tsx" : "app/not-found.tsx", "sitenin dilinde 404 sayfası"],
  ]) {
    if (written.includes(file)) ok(`${file} (${description})`);
    else bad(`${file} çıktıda yok — ${description}`);
  }

  const siteUrl = readFileText("app/site-url.ts") ?? "";
  if (!/NEXT_PUBLIC_SITE_URL/.test(siteUrl)) bad("site-url.ts ortam değişkenini okumuyor");
  else ok("yayın adresi NEXT_PUBLIC_SITE_URL'den geliyor");
  const fixedFiles = ["app/sitemap.ts", "app/robots.ts"].filter((f) => {
    const content = readFileText(f);
    return content === null || /https:\/\/example\.com/.test(content);
  });
  fixedFiles.forEach((f) => bad(`${f} hâlâ sabit example.com içeriyor ya da okunamadı`));
  if (!fixedFiles.length) ok("sitemap/robots sabit adres taşımıyor");
}

// --- Yinelenen bölüm kimliği -----------------------------------------------

step("bölüm kimliği denetimi");
{
  // Kimlik SAYFA BAŞINA benzersiz olmalı: ortak menüdeki blok her sayfada
  // aynı kimliği taşıyor ve bu doğru.
  const counter = new Map();
  for (const page of site.pages) {
    for (const n of page.nodes) {
      const a = n.props?.anchorId;
      const k = `${pagePath(page.slug)}#${a}`;
      if (typeof a === "string" && a.trim()) counter.set(k, (counter.get(k) ?? 0) + 1);
    }
  }
  const duplicates = [...counter].filter(([, n]) => n > 1);
  if (duplicates.length) {
    // Tarayıcı ilk eşleşmeye gider; ikinci bölüme verilen bağlantılar
    // sessizce yanlış yere düşer.
    duplicates.forEach(([a, n]) => bad(`aynı bölüm kimliği ${n} blokta: "${a}"`));
  } else {
    ok(`${counter.size} bölüm kimliğinin hepsi benzersiz`);
  }
}

// --- Gömülü görsel (base64) çıktıya sızmasın -------------------------------

step("gömülü görsel denetimi");

const pageJsonPath = join(app, "content", "site.json");
const pageJson = readFileSync(pageJsonPath, "utf8");
if (/"locked"\s*:/.test(pageJson)) {
  bad("content/site.json içinde editör durumu (locked) var");
} else {
  ok("editör durumu içeriğe sızmamış");
}
if (/data:image\//.test(pageJson)) {
  bad("content/site.json içinde base64 görsel var — gömülü görsel dosyaya çıkarılmamış");
} else {
  ok("content/site.json'da base64 yok");
}

/**
 * Mekanizmayı fiilen çalıştıran gidiş-dönüş testi.
 *
 * Demolarda gömülü görsel yok, dolayısıyla yukarıdaki denetim onlarda
 * kendiliğinden geçer. Sentetik bir site kurmadan "base64 sızmıyor" demek,
 * hiç denenmemiş bir yolu yeşil göstermek olurdu.
 */
{
  // 1x1 webp ve 1x1 png — içerik önemsiz, biçim önemli.
  const WEBP = "UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==";
  const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  const synthetic = {
    ...site,
    // Tek sayfalık sentetik site: ikinci dil yok (ana sayfası da yok).
    meta: { ...site.meta, altLang: undefined, ogImage: `data:image/png;base64,${PNG}` },
    pages: [{ slug: "", title: "Test", nodes: [
      {
        id: "gomulu-test",
        type: "Gallery",
        props: {
          title: "Gömülü görsel testi",
          columns: 3,
          items: [
            {
              src: `data:image/webp;base64,${WEBP}`,
              alt: "gömülü test görseli",
              // srcset basamakları da dosyaya çıkmalı.
              sources: [
                { w: 400, src: `data:image/webp;base64,${WEBP}AA` },
                { w: 800, src: `data:image/webp;base64,${WEBP}BB` },
                { w: 1600, src: `data:image/webp;base64,${WEBP}` },
              ],
            },
            { src: `data:image/webp;base64,${WEBP}`, alt: "aynı görsel, tekrar" },
          ],
          animation: { type: "fade", trigger: "scroll", duration: 500, delay: 0, once: true },
        },
      },
    ] }],
  };

  try {
    const { files: sf, assets: sa } = buildProjectFiles(synthetic, bundle, options);
    const syntheticJson = sf["content/site.json"];

    if (/data:image\//.test(syntheticJson)) {
      bad("sentetik site: base64 content/site.json'da kaldı");
    } else {
      ok("sentetik site: base64 JSON'dan çıkarıldı");
    }

    const paths = [...syntheticJson.matchAll(/"(\/images\/[^"]+)"/g)].map((m) => m[1]);
    const missing = paths.filter((y) => !sa[`public${y}`]);
    if (!paths.length) {
      bad("sentetik site: /images/ yolu üretilmedi");
    } else if (missing.length) {
      bad(`sentetik site: dosyası yazılmayan yol: ${missing.join(", ")}`);
    } else {
      ok(`${paths.length} gömülü görsel public/images/ altına yazıldı`);
    }

    // Aynı görsel iki kez gömülüyse tek dosya olmalı. Toplam dört dosya
    // bekleniyor: 1600'lük ana kaynak (iki öğe paylaşıyor) + 400 + 800 +
    // meta.ogImage.
    const output = JSON.parse(syntheticJson);
    const [a, b] = output.pages[0].nodes[0].props.items.map((i) => i.src);
    const fileCount = Object.keys(sa).length;
    if (a === b && fileCount === 4) {
      ok(`aynı görsel tek dosyaya indirgendi (${fileCount} dosya)`);
    } else {
      bad(`tekilleştirme çalışmadı: ${a} vs ${b}, ${fileCount} dosya`);
    }

    // srcset basamakları
    const sources = output.pages[0].nodes[0].props.items[0].sources ?? [];
    const corrupt = sources.filter((k) => !/^\/images\//.test(k.src));
    if (sources.length !== 3) {
      bad(`srcset basamakları eksik: ${sources.length}/3`);
    } else if (corrupt.length) {
      bad(`srcset basamağı dosyaya çıkmamış: ${corrupt.map((k) => k.w).join(", ")}`);
    } else {
      ok("srcset basamaklarının üçü de public/images/ altında");
    }

    if (!/^\/images\//.test(String(JSON.parse(syntheticJson).meta.ogImage))) {
      bad("sentetik site: meta.ogImage dışa aktarılmadı");
    } else {
      ok("meta.ogImage de dosyaya çıkarıldı");
    }
  } catch (err) {
    bad(`sentetik site kurulamadı: ${err.message}`);
  }
}

// --- Çıktı dili --------------------------------------------------------------
//
// README ve comments sitenin dilinde: "tr" ise Türkçe, başka her dilde
// İngilizce. Kod iki dilde de aynı olmalı — "indirdiğin kod studio'da çalışan
// kodun aynısı" iddiası comments çevrilince de ayakta kalmalı. Bu adım zip'i
// iki dilde bellekte üretip karşılaştırıyor; derleme yukarıdaki sitenin
// kendi diliyle yapılıyor.

step("çıktı dili (README ve comments)");
{
  const ts = (await import("typescript")).default;
  const { commentUnits } = await import("./comments.mjs");
  /*
    İkinci dil sitenin dili olamaz. İkinci dil "en" ise İngilizce yorumlu
    çıktı başka bir dille ("fr") üretiliyor: "tr" dışındaki her dil
    İngilizce yorum alıyor, kod aynı kalmalı.
  */
  const replacement = (lang) => (lang === second ? (lang === "fr" ? "es" : "fr") : lang);
  const inLang = (lang) =>
    buildProjectFiles({ ...site, meta: { ...site.meta, lang: replacement(lang) } }, bundle, options).files;
  const tr = inLang("tr");
  const en = inLang("en");
  const de = inLang("de");

  // 1. Türkçe çıktıda kopyalanan dosyalar kaynağın bayt bayt aynısı.
  // Kendi blokları kullanıcının kodu: kendi dilinde kalır, burada sayılmaz.
  const isUserCode = (f) => f.startsWith("blocks/Custom/");
  const copies = Object.keys(en).filter(
    (f) =>
      (f.startsWith("blocks/") && f !== "blocks/index.ts" && !isUserCode(f)) ||
      (f.startsWith("lib/") && bundle.FILES[f]),
  );
  const changed = copies.filter((f) => en[f] !== bundle.FILES[f]);
  if (changed.length) bad(`English output differs from the source: ${changed.join(", ")}`);
  else ok(`English output: ${copies.length} block/lib files are byte-identical to the source`);

  // 2. İngilizce çıktıda yorumsuz kod Türkçeyle aynı. Karşılaştırma kendi
  //    yorum bulucumuzla DEĞİL, TypeScript'in yorumsuz yazıcısıyla: aralık
  //    hesabı bozulsa bile burada yakalanır.
  const printer = ts.createPrinter({ removeComments: true });
  const stripComments = (path, code) => {
    if (/\.css$/.test(path)) return code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").trim();
    // .astro: baştaki TypeScript yorumsuz yazılıyor, HTML kısmı olduğu gibi.
    if (/\.astro$/.test(path)) {
      const m = /^---\n([\s\S]*?)\n---/.exec(code);
      if (!m) return code;
      return stripComments("on-madde.ts", m[1]) + code.slice(m.index + m[0].length);
    }
    const kind = path.endsWith(".tsx") ? ts.ScriptKind.TSX : path.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.JS;
    return printer.printFile(ts.createSourceFile(path, code, ts.ScriptTarget.Latest, false, kind));
  };
  const codeFiles = Object.keys(tr).filter((f) => /\.(tsx?|mjs|css|astro)$/.test(f) && !isUserCode(f));
  const codeDiffs = codeFiles.filter((f) => stripComments(f, tr[f]) !== stripComments(f, en[f]));
  if (codeDiffs.length) bad(`İngilizce çıktıda yorum dışında değişen kod: ${codeDiffs.join(", ")}`);
  else ok(`İngilizce çıktı: ${codeFiles.length} kod dosyasında comments dışında fark yok`);

  // 3. İngilizce yorumlarda Türkçe kalmamış. Tırnak içindeki örnekler
  //    ("Menüyü aç" gibi) hariç: onlar yorumun konusu.
  const isTurkish = /[ğüşıöçĞÜŞİÖÇ]/;
  const remaining = [];
  for (const f of codeFiles) {
    for (const b of commentUnits(en[f], f)) {
      if (isTurkish.test(b.text.replace(/"[^"\n]*"/g, ""))) remaining.push(`${f}: ${b.text.split("\n")[0].slice(0, 60)}`);
    }
  }
  if (remaining.length) bad(`İngilizce çıktıda Türkçe yorum kaldı:\n    ${remaining.join("\n    ")}`);
  else ok("İngilizce çıktıda Türkçe yorum yok");

  // 4. README dili, ve tabloda olmayan bir dil ("de") İngilizceye düşüyor.
  if (!/^## Çalıştırma$/m.test(tr["README.md"])) bad("Türkçe README beklenen başlıkları taşımıyor");
  else if (!/^## Running it$/m.test(en["README.md"])) bad("İngilizce README beklenen başlıkları taşımıyor");
  // İki dilli sitede sayfa listesi sayfanın dilini yazıyor ("(de)", "(fr)"): o fark sayılmaz.
  else if (
    de["README.md"].replaceAll(`(${replacement("de")})`, "(?)") !== en["README.md"].replaceAll(`(${replacement("en")})`, "(?)")
  )
    bad('"de" dilindeki site İngilizce README almıyor');
  else ok("README sitenin dilinde (tr → Türkçe, en ve diğerleri → İngilizce)");
}

// --- Kurulum ve derleme ----------------------------------------------------

step("npm install");
try {
  npm(["install", "--no-audit", "--no-fund", "--prefer-offline", "--loglevel=error"], app);
  ok("bağımlılıklar kuruldu");
} catch (err) {
  bad(`npm install başarısız:\n${err.stdout ?? ""}${err.stderr ?? ""}`);
}

step("npm run build");
let buildOut = "";
try {
  buildOut = npm(["run", "build"], app);
  ok("build tamamlandı");
} catch (err) {
  buildOut = `${err.stdout ?? ""}${err.stderr ?? ""}`;
  bad("build BAŞARISIZ");
  console.log(buildOut);
  finish();
}

/**
 * Üretilen kodla ilgisi olmayan, ortamdan gelen bilgilendirmeler.
 * Liste BİLEREK dar tutulmuştur — buraya bir şey eklemek, o uyarıyı
 * bir daha asla görmemek demek.
 */
const IGNORED_WARNINGS = [
  // Her seferinde boş bir klasörde derlediğimiz için kaçınılmaz.
  /No build cache found/i,
  // Yalnızca KILN_VERIFY_FONTLAR=atla ile: Google Fonts'a ulaşılamayan ortam.
  ...(skipFonts ? [/No data found for font family/i] : []),
];

const warnLines = buildOut
  .split("\n")
  .filter((l) => /⚠|\bwarn(ing)?\b/i.test(l))
  .filter((l) => l.trim())
  .filter((l) => !IGNORED_WARNINGS.some((re) => re.test(l)));
if (warnLines.length) {
  bad(`build uyarı verdi (${warnLines.length} satır):`);
  warnLines.forEach((l) => console.log(`      ${l.trim()}`));
} else {
  ok("uyarı yok");
}

// --- JS kapalıyken metin görünüyor mu? -------------------------------------

step("SSR HTML denetimi (JS kapalı senaryosu)");

/**
 * Bir sayfanın build'de üretilen HTML dosyası. "index" adresi Next'te ana
 * sayfanın dosyasıyla aynı yola düşerdi; ayrılmış olduğu için export onu
 * zaten reddediyor (lib/pages-core.mjs · AYRILMIS_SLUGLAR).
 */
const pageHtmlPath = (slug) =>
  (astro
    ? [join(app, "dist", `${slug || "index"}.html`)]
    : slug
      ? [join(app, `.next/server/app/${slug}.html`)]
      : [join(app, ".next/server/app/index.html"), join(app, ".next/server/app/page.html")]
  ).find(existsSync);
const htmlPath = pageHtmlPath("");

for (const page of site.pages) {
  const pageHtml = pageHtmlPath(page.slug);
  // Çok sayfalı sitede her mesaj hangi sayfada olduğunu söylesin.
  const locale = multiPage ? `${pagePath(page.slug)}: ` : "";
  // Sayfaya özel ok/bad İLK kullanımdan önce: aşağıdaki "bulunamadı"
  // dalı eskiden bunlara tanımlanmadan çarpıyor (TDZ), betik özetsiz
  // çöküyordu.
  const ok = (msg) => console.log(`  \x1b[32m✓\x1b[0m ${locale}${msg}`);
  const bad = (msg) => {
    console.log(`  \x1b[31m✗\x1b[0m ${locale}${msg}`);
    fail.push(`${locale}${msg}`);
  };
  if (!pageHtml) {
    bad("üretilmiş HTML bulunamadı");
    continue;
  }
  const html = readFileSync(pageHtml, "utf8");
  const texts = [];
  /*
    Sadece GÖRÜNEN metin alanları. Adresler (harita gömme, görsel src,
    tel/mailto), bölüm kimliği, görselin alt metni ve animasyon ayarı
    sayfada metin olarak çıkmaz; onları aramak yanlış alarm. Kimlik 12
    karakteri geçince alarm veriyordu.

    Liste ve nesne alanlarının (items[].title, contact.address) içine de
    iniliyor: eskiden yalnızca üst düzey alanlar aranıyordu, bir kartın
    metni kaybolsa denetim yeşil kalırdı.

    WhatsApp düğmesinin numarası ve hazır mesajı da sayfada yazı değil,
    bağlantının adresinde (wa.me/…?text=…) duruyor.
  */
  const INVISIBLE = new Set([
    "src", "href", "anchorId", "alt", "animation", "icon", "formAction", "logoHref", "number", "prefill",
  ]);
  const collect = (value, path, node) => {
    if (Array.isArray(value)) value.forEach((d, i) => collect(d, `${path}[${i}]`, node));
    else if (value && typeof value === "object") {
      for (const [k, v] of Object.entries(value)) {
        if (!INVISIBLE.has(k) && !/url$/i.test(k)) collect(v, path ? `${path}.${k}` : k, node);
      }
    } else if (typeof value === "string" && value.length > 12 && !/^(https?:|tel:|mailto:|#|\/)/.test(value)) {
      // Yazı metni işaretli yazılıyor ("## Başlık", "**kalın**"); sayfada
      // işaretsiz çıkıyor. İlk satırın işaretsiz hali aranıyor.
      texts.push([path, node.type === "Article" && path === "body" ? stripMarks(value) : value]);
    }
  };
  for (const node of page.nodes) collect(node.props, "", node);
  // Etiketler ayıklanmış metin: bölünmüş başlık <span>'lara ayrıldığı için
  // ham HTML'de kesintisiz geçmiyor, ama tarayıcı ve tarayıcı botu metni
  // birleştirerek okuyor. Doğru soru "kesintisiz mi" değil, "okunur mu".
  const plainText = html
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");

  let missing = 0;
  for (const [key, value] of texts) {
    // Çok satırlı alan (fiyat özellikleri gibi) satır satır ayrı öğelere
    // dönüşüyor; ilk dolu satır aranıyor.
    // Çok satırlı alanlarda (fiyat maddeleri, karşılaştırma değerleri) ilk
    // harf ya da rakam içeren satır aranır: "-" ve "✓" gibi satırlar sayfada
    // simge olarak çizilir, metin olarak geçmez.
    const firstLine =
      value
        .split("\n")
        .map((x) => x.trim())
        .find((x) => /[\p{L}\p{N}]/u.test(x)) ?? "";
    const probe = firstLine.slice(0, 40).split("&")[0].split("<")[0];
    if (probe && !plainText.includes(probe)) {
      bad(`SSR metninde yok (${key}): "${probe}"`);
      missing++;
    }
  }
  if (!missing) ok(`${texts.length} metin alanı SSR metninde okunur`);

  // Arama ve paylaşım: başlık, açıklama, kanonik adres, paylaşım görseli
  // ve noindex. Beklenen değerler studio'nun kullandığı kurallardan
  // (lib/pages-core.mjs) geliyor; şablondaki pageMetadata ayrışırsa düşer.
  {
    const resolvePath = (v) =>
      v
        .replace(/&quot;/g, '"')
        .replace(/&#x27;|&#39;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&");
    const meta = (name) => {
      const m = new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`).exec(html);
      return m ? resolvePath(m[1]) : null;
    };
    const title = /<title>([^<]*)<\/title>/.exec(html);
    const expectedTitle = pageTitle(site, page);
    if (!title || resolvePath(title[1]) !== expectedTitle) {
      bad(`<title> beklenen değil: "${title ? resolvePath(title[1]) : "yok"}" (beklenen "${expectedTitle}")`);
    } else ok(`<title> "${expectedTitle}"`);
    if (meta("description") !== pageDescription(site, page)) {
      bad(`açıklama beklenen değil: "${meta("description")}"`);
    } else ok("açıklama doğru");
    const canonical = /<link rel="canonical" href="([^"]*)"/.exec(html);
    if (!canonical || urlPathname(canonical[1]) !== pagePath(page.slug)) {
      bad(`kanonik adres yanlış: ${canonical ? canonical[1] : "yok"}`);
    } else ok(`kanonik adres ${pagePath(page.slug)}`);
    const image = meta("og:image");
    const custom = pageImage(site, page);
    const card = page.slug ? `/${page.slug}/opengraph-image` : "/opengraph-image";
    if (astro) {
      // Astro çıktısı kart çizmiyor: görsel yoksa etiket de yok.
      if (!custom && image) bad(`görseli olmayan sayfada og:image var: ${image}`);
      else if (custom && (!image || !image.endsWith(custom.replace(/^https?:\/\/[^/]+/, "")))) {
        bad(`og:image sayfanın görseli değil: ${image ?? "yok"}`);
      } else ok(custom ? "og:image sayfanın görseli" : "paylaşım görseli yok, og:image de yok");
    } else if (!image) bad("og:image yok — paylaşılınca görsel çıkmaz");
    else if (custom && !image.endsWith(custom.replace(/^https?:\/\/[^/]+/, ""))) {
      bad(`og:image sayfanın görseli değil: ${image}`);
    } else if (!custom && !urlPathname(image)?.startsWith(card)) {
      bad(`og:image sayfanın kartı değil: ${image}`);
    } else ok(`og:image ${custom ? "sayfanın görseli" : "build'de çizilen kart"}`);
    // Next ve Astro aynı paylaşım etiketlerini basmalı.
    const ogUrl = meta("og:url");
    if (!ogUrl || !canonical || ogUrl !== canonical[1]) bad(`og:url kanonik adresle aynı değil: ${ogUrl ?? "yok"}`);
    else ok("og:url kanonik adresle aynı");
    if (meta("og:site_name") !== site.meta.title) bad(`og:site_name sitenin adı değil: ${meta("og:site_name") ?? "yok"}`);
    else ok("og:site_name sitenin adı");
    if (image) {
      const altText = meta("og:image:alt");
      // Çizilen kartın açıklaması sayfanın adı (dilin ana sayfasında sitenin
      // adı); sayfanın kendi görselininki sayfanın tam başlığı.
      const expectedAlt = custom
        ? pageTitle(site, page)
        : isLangHomePage(page.slug, site.meta)
          ? site.meta.title
          : page.title;
      if (!altText) bad("og:image var ama og:image:alt yok");
      else if (altText !== expectedAlt) bad(`og:image:alt beklenen değil: "${altText}" (beklenen "${expectedAlt}")`);
      else ok("og:image:alt sayfaya ait");
    }
    const robots = meta("robots") ?? "";
    if (page.noindex && !/noindex/.test(robots)) bad("noindex işaretli ama robots meta'sı yok");
    else if (!page.noindex && /noindex/.test(robots)) bad("sayfa arama motorlarından gizlenmiş");
    else if (page.noindex) ok("arama motorlarından gizli (noindex)");
  }

  // JSON-LD: işletme adındaki "</script>" script'i erken kapatmamalı.
  if (expectsLd) {
    // Yazı sayfalarında ikinci bir JSON-LD (BlogPosting) daha var; işletme
    // bilgisi LocalBusiness olanı.
    const all = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    const ld = all.find((m) => m[1].includes("LocalBusiness")) ?? null;
    let name = null;
    try {
      name = ld ? JSON.parse(ld[1]).name : null;
    } catch {
      name = null;
    }
    if (!ld) bad("JSON-LD script'i HTML'de yok");
    else if (html.includes(LD_TRAP)) bad("JSON-LD kaçışsız: işletme adındaki </script> HTML'e ham düştü");
    else if (!name || !name.endsWith(LD_TRAP)) bad(`JSON-LD ayrıştırılamadı ya da ad bozuk: ${String(name).slice(0, 80)}`);
    else ok("JSON-LD kaçışlı: </script> içeren işletme adı script'i kapatmıyor");
  }

  // Fontlar next/font ile mi geliyor, CDN'den mi?
  const cdn = /fonts\.googleapis\.com|fonts\.gstatic\.com|@import\s+url\(/i;
  if (cdn.test(html)) bad("fontlar CDN'den çekiliyor — next/font kullanılmalı");
  else ok("font CDN linki yok");

  // Dosya adında birden fazla nokta var: <hash>.p.<hash>.woff2
  const selfHosted =
    html.match(astro ? /\/_astro\/fonts\/[\w.-]+\.woff2?/g : /\/_next\/static\/media\/[\w.-]+\.woff2?/g) ?? [];
  const hasCatalog = ["heading", "body"].some((slot) => isCatalogKey(site.tokens?.font?.[slot]));
  if (selfHosted.length) ok(`${selfHosted.length} font dosyası kendi alanından servis ediliyor`);
  else if (skipFonts) {
    if (page === site.pages[0]) console.log("  · font dosyaları denetlenmedi (KILN_VERIFY_FONTLAR=atla)");
  }
  // Katalog dışı (sistem) fontta indirilecek dosya yok; bu Next'te de böyle.
  else if (!hasCatalog) ok("katalog fontu yok, sistem fontu kullanılıyor");
  else bad("kendi alanından servis edilen font dosyası bulunamadı");

  // JS'siz koruma katmanları duruyor mu?
  if (/classList\.add\("js"\)/.test(html)) ok("js sınıfı satır içi script ile ekleniyor");
  else bad("js sınıfını ekleyen satır içi script yok — JS kapalıyken metin gizli kalabilir");

  // Başlık metni HTML'de TEK KEZ geçmeli.
  // Bölünmüş başlıkta bir ara sr-only kopya + görünür parçalar üretiliyordu
  // ve h1.textContent başlığı çift veriyordu (arama motoru çift okuyor).
  for (const node of page.nodes) {
    const title = node.props?.title;
    const anim = node.props?.animation;
    if (typeof title !== "string" || !title.trim()) continue;
    if (!anim || anim.splitBy === "none" || !anim.splitBy) continue;

    // Parçalanmış başlıkta düz metin aranmaz; kelimelerin tekrar sayısına bakılır.
    const firstWord = title.trim().split(/\s+/)[0];
    const occurrences = html.split(`>${firstWord}<`).length - 1;
    if (occurrences > 1) {
      bad(`bölünmüş başlık HTML'de ${occurrences} kez geçiyor (çift metin): "${firstWord}"`);
    } else {
      ok(`bölünmüş başlık tek kez geçiyor ("${firstWord}")`);
    }
  }

  // Görseller dizi/nesne içinde de olabiliyor (Gallery items[],
  // Features items[].image). Önceki kontrol yalnızca props'un ilk
  // seviyesine bakıyordu, bu yüzden o demolarda kural 7 sessizce
  // doğrulanmadan geçiyordu.
  const images = [];
  const walk = (value) => {
    if (Array.isArray(value)) return value.forEach(walk);
    if (!value || typeof value !== "object") return;
    // Adresi boş görsel <img> basmıyor (Media yer tutucu çiziyor); alt
    // denetimi yalnızca gerçekten basılanlar için anlamlı.
    if (typeof value.src === "string" && value.src.trim() && "alt" in value) {
      images.push(value);
    }
    Object.values(value).forEach(walk);
  };
  page.nodes.forEach((n) => walk(n.props));

  const emptyAlt = images.filter((img) => !img.alt || !String(img.alt).trim());
  if (emptyAlt.length) {
    bad(`${emptyAlt.length} görselin alt metni boş: ${emptyAlt.map((i) => i.src).join(", ")}`);
  }
  // React öznitelik değerlerini kaçırarak basar (Alsancak'ta -> Alsancak&#x27;ta).
  // Ham karşılaştırma, doğru basılmış alt metnini "yok" sanıyordu.
  const attrEsc = (s) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#x27;");
  const missingAlts = images.filter(
    (img) => img.alt && !html.includes(`alt="${attrEsc(String(img.alt))}"`),
  );
  for (const img of missingAlts) bad(`alt metni HTML'de yok: ${img.alt}`);

  // Boş alan = eleman hiç basılmasın. Boş bir <h1> ekran okuyucuda adsız bir
  // başlık, sayfada da görünmez bir boşluk bırakıyordu.
  const emptyElements = [...html.matchAll(/<(h1|h2|h3|p|blockquote|figcaption)\b[^>]*>\s*<\/\1>/g)];
  if (emptyElements.length) {
    bad(`${emptyElements.length} boş metin elemanı: ${emptyElements.map((m) => m[1]).join(", ")}`);
  } else ok("boş metin elemanı yok");
  const emptyLinks = [...html.matchAll(/<a\b[^>]*>\s*<\/a>/g)];
  if (emptyLinks.length) bad(`${emptyLinks.length} boş bağlantı (erişilebilir adı yok)`);

  if (!images.length) ok("sayfada görsel yok");
  else if (!emptyAlt.length && !missingAlts.length) {
    ok(`${images.length} görselin alt metni yerinde`);
  }
}

// ---------------------------------------------------------------------------

// --- Site haritası ----------------------------------------------------------
//
// Her listelenebilir sayfa bir kez; noindex'li sayfalar hiç.

if (custom.size) {
  step("kendi blokları");
  /*
    Kendi bloğu derlendi mi değil, ÇİZİLDİ mi: kayıt defterine düşmeyen bir
    blok sessizce null döner (lib/render.tsx), build yine yeşil kalır.
    Bloğun düz metin prop'ları sayfanın HTML'inde aranıyor.
  */
  for (const page of site.pages) {
    const nodes = page.nodes.filter((n) => custom.has(n.type));
    if (!nodes.length) continue;
    const path = pageHtmlPath(page.slug);
    const html = path ? readFileSync(path, "utf8") : "";
    for (const n of nodes) {
      const textValues = Object.values(n.props ?? {}).filter(
        (v) => typeof v === "string" && v.length > 3 && !/[&<>"'/#]/.test(v),
      );
      const missing = textValues.filter((m) => !html.includes(m));
      if (!textValues.length) ok(`${pagePath(page.slug)}: ${n.type} (metin prop'u yok, atlandı)`);
      else if (missing.length) bad(`${pagePath(page.slug)}: ${n.type} sayfada çizilmemiş: ${missing.join(" · ")}`);
      else ok(`${pagePath(page.slug)}: ${n.type} çizilmiş (${textValues.length} metin)`);
    }
  }
}

step("site haritası");
{
  const path = join(app, astro ? "dist/sitemap.xml" : ".next/server/app/sitemap.xml.body");
  if (!existsSync(path)) bad("sitemap.xml üretilmemiş");
  else {
    const xml = readFileSync(path, "utf8");
    const paths = [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
    const expected = site.pages.filter((p) => !p.noindex).map((p) => pagePath(p.slug));
    const missing = expected.filter((y) => !paths.includes(y));
    const extra = paths.filter((y) => !expected.includes(y));
    if (missing.length) bad(`site haritasında eksik sayfa: ${missing.join(", ")}`);
    if (extra.length) bad(`site haritasında olmaması gereken adres: ${extra.join(", ")}`);
    if (!missing.length && !extra.length) {
      const hidden = site.pages.length - expected.length;
      ok(`site haritası ${expected.length} sayfa${hidden ? `, ${hidden} gizli sayfa dışarıda` : ""}`);
    }
  }
  const robotsPath = join(app, astro ? "dist/robots.txt" : ".next/server/app/robots.txt.body");
  if (!existsSync(robotsPath) || !/Sitemap: .*\/sitemap\.xml/.test(readFileSync(robotsPath, "utf8"))) {
    bad("robots.txt site haritasını göstermiyor");
  } else ok("robots.txt site haritasını gösteriyor");
}

// --- Blog -------------------------------------------------------------------
//
// Yazı listesi her yazıyı (sınır varsa ilk N'yi) en yeni üstte ve kendi
// adresine bağlı göstermeli; yazı sayfası tarihini <time> ile, başlığını
// <h1>'de basmalı, "makale" olarak paylaşılmalı ve BlogPosting JSON-LD'si
// taşımalı. Beklenen liste studio'nun kuralıyla burada yeniden kuruluyor.

const allPosts = site.pages
  .filter((p) => p.slug && p.post)
  .sort((a, b) => (a.post.date < b.post.date ? 1 : a.post.date > b.post.date ? -1 : 0));
const listPages = site.pages.filter((p) => p.nodes.some((n) => n.type === "BlogList"));

if (allPosts.length || listPages.length) {
  step("blog");
  const resolvePath = (v) =>
    v
      .replace(/&quot;/g, '"')
      .replace(/&#x27;|&#39;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&");

  for (const page of listPages) {
    const path = pageHtmlPath(page.slug);
    if (!path) continue;
    const html = resolvePath(readFileSync(path, "utf8"));
    // İki dilli sitede liste yalnızca sayfanın dilindeki yazıları gösteriyor.
    const locale = pageLang(page.slug, site.meta);
    const posts = allPosts.filter((y) => pageLang(y.slug, site.meta) === locale);
    for (const list of page.nodes.filter((n) => n.type === "BlogList")) {
      const limit = Number(list.props.limit) > 0 ? Number(list.props.limit) : posts.length;
      const expected = posts.slice(0, limit);
      const escape = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const find = (y) => html.search(new RegExp(`<a href="/${y.slug}"[^>]*>${escape(y.title)}</a>`));
      const positions = expected.map(find);
      const missing = expected.filter((_, i) => positions[i] < 0).map((y) => y.slug);
      const extra = posts.slice(limit).filter((y) => find(y) >= 0);
      const inOrder = positions.every((k, i) => i === 0 || k > positions[i - 1]);
      const locale = `${pagePath(page.slug)} (${list.id})`;
      if (missing.length) bad(`${locale}: listede olmayan yazı: ${missing.join(", ")}`);
      else if (extra.length) bad(`${locale}: sınırın dışındaki yazı listede: ${extra.map((y) => y.slug).join(", ")}`);
      else if (!inOrder) bad(`${locale}: yazılar en yeni üstte sıralı değil`);
      else ok(`${locale}: ${expected.length} yazı listede, en yeni üstte`);
    }
  }

  for (const post of allPosts) {
    const path = pageHtmlPath(post.slug);
    const locale = pagePath(post.slug);
    if (!path) {
      bad(`${locale}: yazının HTML'i yok`);
      continue;
    }
    const html = readFileSync(path, "utf8");
    const plain = resolvePath(html);
    if (post.nodes.some((n) => n.type === "PostHeader")) {
      if (!plain.includes(`<time dateTime="${post.post.date}"`) && !plain.includes(`<time datetime="${post.post.date}"`)) {
        bad(`${locale}: yayın tarihi <time> ile basılmamış`);
      } else ok(`${locale}: tarih <time datetime="${post.post.date}">`);
      const h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(plain);
      if (!h1 || h1[1].replace(/<[^>]+>/g, "") !== post.title) bad(`${locale}: <h1> yazının başlığı değil`);
      else ok(`${locale}: <h1> yazının başlığı`);
    }
    if (!/<meta property="og:type" content="article"/.test(html)) bad(`${locale}: og:type "article" değil`);
    else ok(`${locale}: paylaşımda makale, yayın tarihiyle`);
    const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map((m) => {
        try {
          return JSON.parse(m[1]);
        } catch {
          return null;
        }
      })
      .find((j) => j?.["@type"] === "BlogPosting");
    if (!ld) bad(`${locale}: BlogPosting JSON-LD yok`);
    else if (ld.headline !== post.title || ld.datePublished !== post.post.date) {
      bad(`${locale}: BlogPosting başlığı ya da tarihi yanlış`);
    } else ok(`${locale}: BlogPosting JSON-LD`);
  }
}

// --- Sayfalar arası bağlantılar ---------------------------------------------
//
// "/surec#sss" o sayfada o kimlikte bir bölüme gitmeli; gitmiyorsa
// denetim düşer. Derlenmiş HTML'den okunuyor, yani blokların gerçekten
// bastığı bağlantılar denetleniyor.
//
// Sitede olmayan bir yol ("/blog") yalnızca not ediliyor, düşürmüyor: aynı
// alan adında başka bir uygulama o yolu sunuyor olabilir. Kiln'in kendi
// tanıtım sayfası da studio'nun "/edit" ve "/preview/…" yollarına gidiyor.

step("sayfalar arası bağlantılar");
{
  const paths = new Map(site.pages.map((p) => [pagePath(p.slug), p]));
  const broken = new Set();
  const outside = new Set();
  let num = 0;
  for (const page of site.pages) {
    const path = pageHtmlPath(page.slug);
    if (!path) continue;
    const html = readFileSync(path, "utf8");
    for (const m of html.matchAll(/<a\b[^>]*\shref="(\/[^"]*)"/g)) {
      const href = m[1].replace(/&amp;/g, "&");
      // Dosyalar (/images/x.webp, /demo/y.pdf) ve Next'in kendi yolları değil.
      if (href.startsWith("//") || href.startsWith("/_next/") || href.startsWith("/_astro/")) continue;
      if (/\.[a-z0-9]{2,5}$/i.test(href.split(/[?#]/)[0])) continue;
      const [path, anchor] = href.split("#");
      const pathPart = path.split("?")[0];
      const target = paths.get(pathPart.replace(/\/$/, "") || "/");
      if (!target) {
        outside.add(pathPart);
        continue;
      }
      num += 1;
      if (anchor) {
        const targetHtml = readFileSync(pageHtmlPath(target.slug), "utf8");
        if (!targetHtml.includes(` id="${anchor}"`)) {
          broken.add(`${pagePath(page.slug)} → ${href} (o sayfada #${anchor} yok)`);
        }
      }
    }
  }
  if (broken.size) [...broken].forEach((k) => bad(`kırık iç bağlantı: ${k}`));
  else ok(num ? `${num} iç bağlantı denetlendi, bölümlerin hepsi yerinde` : "sayfalar arası bağlantı yok");
  if (outside.size) {
    console.log(`  · sitede sayfası olmayan yollar (başka bir uygulama sunmalı): ${[...outside].join(", ")}`);
  }
}

// --- Sabit dize denetimi ----------------------------------------------------
//
// Bloklarda ekran okuyucuya giden metinler sabit Türkçe yazılmıştı:
// İngilizce bir site indirdiğinizde menü düğmesi "Menüyü aç" diyordu.
// Artık hepsi lib/block-text.ts'ten, site diline göre geliyor.
//
// Denetim Türkçe HARFE bakmıyor. Bakmayı denedim ve kaçırdı: "slayta git"
// içinde tek bir Türkçe karakter yok. Kural yapısal — metin taşıyan
// öznitelikler düz dize alamaz, ya bt() ya da prop olmak zorunda.

step("sabit dize denetimi");
{
  const TEXT_ATTRIBUTES = ["aria-label", "aria-roledescription", "aria-description", "title", "placeholder"];
  const sources = written.filter(
    (f) => (f.startsWith("blocks/") || f.startsWith("lib/")) && /\.tsx?$/.test(f),
  );
  const read = (f) => readFileSync(join(app, f), "utf8");

  const stripComments = (code) =>
    code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

  /**
   * Öznitelik ifadesini SÜSLÜ PARANTEZ EŞLEYEREK çıkarır.
   *
   * Önce regex'le denendi ve kaçırdı: aria-label={`${i + 1}. slayta git`}
   * içindeki ${...} kapanışı ifadeyi erken kesiyor, geriye tek tırnak
   * kalıyor ve dize sayılmıyordu. Tam da yakalaması gereken satırdı.
   */
  const extractExpr = (code, opening) => {
    let depth = 0;
    let quote = null;
    for (let j = opening; j < code.length; j += 1) {
      const c = code[j];
      if (quote) {
        if (c === "\\") j += 1;
        else if (c === quote) quote = null;
        continue;
      }
      if (c === '"' || c === "'" || c === "`") quote = c;
      else if (c === "{") depth += 1;
      else if (c === "}") {
        depth -= 1;
        if (depth === 0) return code.slice(opening + 1, j);
      }
    }
    return null;
  };

  // bt(...) çağrılarındaki dizeler sözlük anahtarı — onlar meşru.
  // bt(...) çağrıları ve ${...} ara değerleri meşru: ilki sözlükten geliyor,
  // ikincisi kod (`${items.length}` dize değil, değişken adı).
  const withoutBt = (expr) =>
    expr.replace(/bt\([\s\S]*?\)/g, "").replace(/\$\{[^}]*\}/g, "");
  const hasString = (expr) => /(["'`])(?:[^"'`\\]|\\.)*[A-Za-z]{2}(?:[^"'`\\]|\\.)*\1/.test(expr);

  const constants = [];
  for (const f of sources) {
    const code = stripComments(read(f));
    for (const attr of TEXT_ATTRIBUTES) {
      for (const m of code.matchAll(new RegExp(`${attr}=(["{])`, "g"))) {
        if (m[1] === '"') {
          const last = code.indexOf('"', m.index + attr.length + 2);
          constants.push(`${f}: ${attr}="${code.slice(m.index + attr.length + 2, last)}"`);
          continue;
        }
        const expr = extractExpr(code, m.index + attr.length + 1);
        if (expr !== null && hasString(withoutBt(expr))) {
          constants.push(`${f}: ${attr}={${expr.trim().slice(0, 60)}}`);
        }
      }
    }
  }
  if (constants.length) {
    bad(`${constants.length} sabit metin özniteliği (site diline uymaz):\n    ` + constants.join("\n    "));
  } else {
    ok(`${sources.length} kaynak dosyada sabit metin özniteliği yok`);
  }

  // Basılan HTML gerçekten sitenin dilinde mi? Kaynak temiz olsa bile
  // lang geçilmezse sözlük varsayılana düşer ve kimse fark etmez.
  const btSource = written.includes("lib/block-text.ts") ? read("lib/block-text.ts") : null;
  if (!btSource) {
    bad("lib/block-text.ts çıktıda yok");
  } else if (htmlPath) {
    const html = readFileSync(htmlPath, "utf8");
    const langs = {};
    for (const m of btSource.matchAll(/^  (\w+): \{$([\s\S]*?)^  \},$/gm)) {
      langs[m[1]] = [...m[2].matchAll(/: "([^"]+)"/g)].map((x) => x[1]);
    }
    const siteLang = (site.meta.lang ?? "en").toLowerCase().split("-")[0];
    const expected = langs[siteLang] ?? langs.en;
    const foreign = Object.entries(langs)
      .filter(([d]) => d !== siteLang && langs[d])
      .flatMap(([d, strings]) =>
        strings
          // Yer tutuculu dizeler ham haliyle HTML'de görünmez.
          .filter((t) => !t.includes("{") && !expected.includes(t))
          .filter((t) => html.includes(`"${t}"`) || html.includes(`>${t}<`))
          .map((t) => `${d}: "${t}"`),
      );
    if (foreign.length) {
      bad(`HTML'de site dili (${siteLang}) DIŞINDA sözlük dizesi var: ${foreign.join(", ")}`);
    } else {
      ok(`sözlük dizeleri site diline uyuyor (${siteLang})`);
    }
  }
}

// ---------------------------------------------------------------------------

// --- İki dil -----------------------------------------------------------------
//
// Her sayfa kendi dilini <html lang>'de söylüyor; çevirisi olan sayfa iki
// dildeki adresini hreflang ile gösteriyor (x-default sitenin dilinde),
// çevirisi olmayanda hreflang yok. Dil seçicinin bağlantıları studio'nun
// kuralıyla (dilBaglantilari) aynı yere gidiyor.

if (second) {
  step("iki dil");
  for (const page of site.pages) {
    const path = pageHtmlPath(page.slug);
    const route = pagePath(page.slug);
    if (!path) {
      bad(`${route}: HTML bulunamadı`);
      continue;
    }
    const html = readFileSync(path, "utf8");
    const locale = pageLang(page.slug, site.meta);
    const lang = /<html[^>]*\slang="([^"]*)"/.exec(html)?.[1];
    if (lang !== locale) bad(`${route}: <html lang="${lang ?? ""}"> (beklenen "${locale}")`);
    else ok(`${locale}: <html lang="${locale}">`);

    const alternates = [...html.matchAll(/<link rel="alternate" href[Ll]ang="([^"]*)" href="([^"]*)"/g)].map(
      (m) => `${m[1]} ${urlPathname(m[2])}`,
    );
    // Çevirinin adresi; ana sayfanınki "" (boş ama var), yoksa null.
    const es = translationPeer(site.pages, page.slug, site.meta);
    const expected =
      es !== null
        ? [page.slug, es]
            .map((s) => `${pageLang(s, site.meta)} ${pagePath(s)}`)
            .concat(`x-default ${pagePath(isInSecondLang(page.slug, second) ? es : page.slug)}`)
            .sort()
        : [];
    if (alternates.sort().join(" | ") !== expected.join(" | ")) {
      bad(`${locale}: hreflang beklenen değil: ${alternates.join(", ") || "yok"} (beklenen ${expected.join(", ") || "yok"})`);
    } else ok(`${locale}: ${es !== null ? `hreflang ${expected.length} adres` : "çevirisi yok, hreflang yok"}`);

    if (page.nodes.some((n) => n.type === "LanguageSwitch")) {
      // Dil seçicinin bağlantıları hreflang taşıyan <a>'lar (<link>'ler değil).
      const tags = [...html.matchAll(/<a [^>]*href[Ll]ang="[^"]*"[^>]*>/g)].map((m) => m[0]);
      const attribute = (label, name) => new RegExp(`\\s${name}="([^"]*)"`).exec(label)?.[1];
      const links = tags.map((e) => `${attribute(e, "lang")} ${attribute(e, "href")}`);
      const requested = langLinks(site.pages, page.slug, site.meta).map((d) => `${d.lang} ${d.href}`);
      const open = tags.find((e) => /aria-current="page"/.test(e));
      const activeLang = open ? attribute(open, "lang") : undefined;
      if (links.join(" | ") !== requested.join(" | ")) {
        bad(`${locale}: dil seçici bağlantıları ${links.join(", ") || "yok"} (beklenen ${requested.join(", ")})`);
      } else if (activeLang !== locale) bad(`${locale}: dil seçicide açık dil "${activeLang ?? ""}" (beklenen "${locale}")`);
      else ok(`${locale}: dil seçici ${requested.join(", ")}`);
    }
  }

  // Site haritası da sayfanın öteki dildeki hâlini söylüyor.
  const sitemapPath = join(app, astro ? "dist/sitemap.xml" : ".next/server/app/sitemap.xml.body");
  const map = existsSync(sitemapPath) ? readFileSync(sitemapPath, "utf8") : "";
  const paired = site.pages.filter((p) => !p.noindex && translationPeer(site.pages, p.slug, site.meta) !== null);
  const line = (map.match(/<xhtml:link[^>]*hreflang="/g) ?? []).length;
  if (paired.length && !line) bad("site haritasında hreflang yok");
  else ok(`site haritasında ${line} hreflang satırı (${paired.length} çevrili sayfa)`);
}

// --- Animasyon CSS güvenlik ağları ------------------------------------------

step("Animasyon CSS'i denetleniyor");
const cssFiles = [];
const cssDir = join(app, astro ? "dist/_astro" : ".next/static/chunks");
if (existsSync(cssDir)) {
  for (const f of readdirSync(cssDir)) {
    if (f.endsWith(".css")) cssFiles.push(readFileSync(join(cssDir, f), "utf8"));
  }
}
const allCss = cssFiles.join("\n");

if (!allCss) {
  bad("üretilmiş CSS bulunamadı");
} else {
  // prefers-reduced-motion: hareketi kapatan kullanıcı animasyon görmemeli
  const rm = allCss.match(/@media[^{]*prefers-reduced-motion[^{]*\{([\s\S]{0,400})/);
  if (!rm) {
    bad("prefers-reduced-motion bloğu CSS'te yok");
  } else if (!/opacity:\s*1/.test(rm[1]) || !/transition:\s*none/.test(rm[1])) {
    bad(`prefers-reduced-motion bloğu animasyonu nötrlemiyor: ${rm[1].slice(0, 120)}`);
  } else {
    ok("prefers-reduced-motion animasyonu kapatıyor");
  }

  // Birden çok scripting: none bloğu olabilir (önce-sonra kaydırıcısı
  // JavaScript kapalıyken gizleniyor); içeriği gösteren biri yeter.
  const sc = [...allCss.matchAll(/@media[^{]*scripting:\s*none[^{]*\{([\s\S]{0,400})/g)];
  if (!sc.length) bad("scripting: none bloğu CSS'te yok");
  else if (!sc.some((m) => /opacity:\s*1/.test(m[1]))) bad("scripting: none bloğu içeriği göstermiyor");
  else ok("scripting: none içeriği görünür tutuyor");

  if (/\.js\s+\[data-anim\]/.test(allCss)) ok("gizleme .js sınıfına bağlı");
  else bad("gizleme .js sınıfına bağlı değil");
}

// Animasyon yüzünden fazladan client bileşeni gelmiş mi?
step("Client bileşeni sayımı");
// Yönerge, kendi başına bir satır olmalı — yorum içinde geçen
// "use client" ifadesi client bileşeni yapmaz.
const CLIENT_DIRECTIVE = /^\s*["']use client["'];?\s*$/m;
const clientFiles = written.filter((f) => {
  if (!/\.(tsx|ts)$/.test(f)) return false;
  return CLIENT_DIRECTIVE.test(readFileSync(join(app, f), "utf8"));
});
// İzin verilen client bileşenleri: lib/Reveal + (kullanılıyorsa) Carousel.
// lib/ altında Reveal dışında client bileşeni OLMAMALI — SplitText, styles,
// anim ve responsive sunucuda kalmalı.
// Reveal artık sunucu bileşeni; gözlemci <head>'deki satır içi script'te.
// Çıktıda client bileşeni yalnızca Carousel (o da kullanılırsa).
const allowed = new Set(["blocks/Carousel/Carousel.tsx"]);
const unexpected = clientFiles.filter((f) => !allowed.has(f));
const libClient = clientFiles.filter((f) => f.startsWith("lib/"));

if (unexpected.length) {
  bad(`beklenmeyen client bileşeni: ${unexpected.join(", ")}`);
} else if (libClient.length) {
  bad(`lib/ altında fazladan client bileşeni: ${libClient.join(", ")}`);
} else {
  ok(
    clientFiles.length
      ? `client bileşenleri: ${clientFiles.join(", ")}`
      : "client bileşeni YOK — animasyon tamamen sunucu + satır içi script",
  );
}

if (astro) {
  /*
    Astro'da tarayıcıda çalışan blok bir "ada": client:visible ile çizilir,
    HTML'de <astro-island> olarak durur. Carousel sayısı kadar ada olmalı,
    fazlası değil (her blok ada olursa sayfa bütün React'i taşır).
  */
  step("Astro adaları");
  const islandTypes = new Set(clientFiles.flatMap((f) => Object.entries(bundle.BLOCK_FILES).filter(([, y]) => y === f).map(([t]) => t)));
  for (const page of site.pages) {
    const path = pageHtmlPath(page.slug);
    if (!path) continue;
    const html = readFileSync(path, "utf8");
    const islands = [...html.matchAll(/<astro-island\b[^>]*component-url="([^"]+)"/g)].map((m) => m[1]);
    const expected = page.nodes.filter((n) => islandTypes.has(n.type)).length;
    const locale = pagePath(page.slug);
    if (islands.length !== expected) bad(`${locale}: ${islands.length} ada var, ${expected} bekleniyordu`);
    else if (islands.some((u) => !existsSync(join(app, "dist", u)))) bad(`${locale}: adanın JavaScript dosyası yok`);
    else if (expected) ok(`${locale}: ${expected} ada (client:visible), dosyaları yerinde`);
  }
  // Tarayıcı paketinde process.env kalırsa sayfada "process is not defined" atar.
  const jsDir = join(app, "dist/_astro");
  const withProcess = readdirSync(jsDir).filter(
    (f) => f.endsWith(".js") && /process\.env/.test(readFileSync(join(jsDir, f), "utf8")),
  );
  if (withProcess.length) bad(`tarayıcı paketinde process.env kalmış: ${withProcess.join(", ")}`);
  else ok("tarayıcı paketinde process.env yok");
}

finish();
