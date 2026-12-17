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
const secenek = { hedef: astro ? "astro" : "next" };
const fontlarAtla = astro && process.env.KILN_VERIFY_FONTLAR === "atla";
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
function bitir() {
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
function dosyaOku(yol) {
  try {
    return readFileSync(join(app, yol), "utf8");
  } catch {
    bad(`${yol} okunamadı`);
    return null;
  }
}

/** Mutlak adresin yolu; adres mutlak değilse ya da bozuksa null. */
function adresYolu(adres) {
  try {
    return new URL(adres).pathname;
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
  const npmBetigi = process.env.npm_execpath;
  if (npmBetigi && /\.c?js$/.test(npmBetigi)) return run(process.execPath, [npmBetigi, ...args], cwd);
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
  ceviriEsi,
  dilAnaSayfasiMi,
  dilBaglantilari,
  ikinciDil,
  ikinciDildeMi,
  sayfaAciklamasi,
  sayfaBasligi,
  sayfaDili,
  sayfaGorseli,
  sayfaYolu,
  sayfalaraTasi,
  tumDugumler,
} = await import("../lib/pages-core.mjs");
const bundle = await import("../generated/files.mjs");
const { ozelBloklar, ozelBlokDosyasi } = await import("../lib/ozel-blok-core.mjs");
const { isCatalogKey } = await import("../lib/font-catalog.mjs");

/** Yazı metninin ilk dolu satırı, işaretleri (##, -, >, **, [](…)) atılmış. */
function isaretsiz(metin) {
  const satir = metin.split("\n").map((x) => x.trim()).find(Boolean) ?? "";
  return satir
    .replace(/^(#{2,3}|[-*]|\d+[.)]|>)\s+/, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\*\*?/g, "");
}

// Mutlak yol da kabul edilmeli: CI dışında elle bir site.json denemek yaygın.
const resolvedSite = isAbsolute(sitePath) ? sitePath : join(ROOT, sitePath);
// Tek sayfalık eski (1. sürüm) dosyalar da denenebilsin: editörün okuduğu
// biçime çevriliyor. Export aynısını kendisi de yapıyor.
const site = sayfalaraTasi(JSON.parse(readFileSync(resolvedSite, "utf8")));
const cokSayfa = site.pages.length > 1;

/*
  İki dilli site: ikinci dilin sayfaları "en", "en/about" adreslerinde. Her
  dilin kendi ana sayfası var; [slug] rotası o dilde ana sayfa dışında sayfa
  varsa yazılıyor. Next'te her dil kendi rota grubunda ("(site)", "(en)"),
  ortak kabuk app/kok.tsx'te.
*/
const ikinci = ikinciDil(site.meta);
const birincilSayisi = site.pages.filter((p) => !ikinciDildeMi(p.slug, ikinci)).length;
const ikinciSayisi = site.pages.length - birincilSayisi;
const nextGrup = ikinci ? "app/(site)/" : "app/";

/**
 * JSON-LD kaçış tuzağı. İşletme adı yalnızca JSON-LD'de basılıyor; sonuna
 * script kapanışı eklenip derlenen HTML'de script'in bozulmadığına bakılır
 * (bkz. "JSON-LD" adımı). Kaçış yoksa ikinci <script> sayfada çalışır.
 */
const LD_TUZAK = "</script><script>window.__kilnLd=1</script>";
const ldBekleniyor = Boolean(site.meta?.business?.name);
if (ldBekleniyor) site.meta.business.name += ` ${LD_TUZAK}`;
// --- Tarayıcı yolu Node yoluyla aynı paketi mi kullanıyor? -----------------

step("tarayıcı export yolu");
{
  /**
   * Bu betik paketi bütün import ediyor; tarayıcı ise lib/export.ts'in
   * verdiği nesneyi kullanıyor. İkisi ayrılırsa CI yeşil kalırken indirilen
   * proje bozuk çıkıyor — bir kez oldu: PUBLIC_ASSETS ve BLOCK_DEPS eksikti,
   * varsayılan görseller 404 verdi, Carousel'li projeler derlenmedi.
   */
  const kaynak = readFileSync(join(ROOT, "lib", "export.ts"), "utf8");
  const moduleAnahtarlari = Object.keys(bundle).filter((k) => k !== "default");
  const ns = /import\s+\*\s+as\s+(\w+)\s+from\s+["']@\/generated\/files["']/.exec(kaynak);
  const literal = /const\s+bundle\s*=\s*\{([^}]*)\}/.exec(kaynak);

  if (ns) {
    const ad = ns[1];
    if (new RegExp(`buildZip\\(\\s*site\\s*,\\s*${ad}\\s*,`).test(kaynak)) {
      ok(`tarayıcı paketi bütün geçiyor (import * as ${ad}) — ${moduleAnahtarlari.length} anahtar`);
    } else {
      bad(`lib/export.ts namespace import ediyor ama buildZip'e ${ad} verilmiyor`);
    }
  } else if (literal) {
    const verilen = literal[1].split(",").map((t) => t.split(":")[0].trim()).filter(Boolean);
    const eksik = moduleAnahtarlari.filter((k) => !verilen.includes(k));
    if (eksik.length) {
      bad(
        "lib/export.ts paketi EKSİK kuruyor — tarayıcıdan inen zip Node'unkinden farklı. " +
          `Eksik: ${eksik.join(", ")}`,
      );
    } else {
      ok("tarayıcı paketi tüm anahtarları taşıyor");
    }
  } else {
    bad("lib/export.ts içinde paket bulunamadı — export yolu değişmiş olabilir");
  }
}

step(`Zip üretiliyor — ${sitePath}${astro ? " (Astro)" : ""}`);
const zip = buildZip(site, bundle, JSZip, secenek);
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

const usedTypes = [...new Set(tumDugumler(site).map((n) => n.type))];

// Kullanılmayan blokların npm bağımlılıkları çıktıya SIZMAMALI.
// (ör. Carousel yoksa embla-carousel-react package.json'da olmamalı)
const kullanilan = new Set();
for (const t of usedTypes) {
  for (const pkg of Object.keys(bundle.BLOCK_DEPS?.[t] ?? {})) kullanilan.add(pkg);
}
const kullanilmayan = new Set();
for (const [type, deps] of Object.entries(bundle.BLOCK_DEPS ?? {})) {
  if (usedTypes.includes(type)) continue;
  for (const pkg of Object.keys(deps)) if (!kullanilan.has(pkg)) kullanilmayan.add(pkg);
}
const sizan = [...kullanilmayan].filter((pkg) => pkg in allDeps);
if (sizan.length) {
  bad(`kullanılmayan blok bağımlılığı çıktıya sızmış: ${sizan.join(", ")}`);
} else if (kullanilmayan.size) {
  ok(`kullanılmayan blok bağımlılığı sızmamış (${[...kullanilmayan].join(", ")})`);
}
for (const pkg of kullanilan) {
  if (pkg in allDeps) ok(`kullanılan blok bağımlılığı var: ${pkg}`);
  else bad(`kullanılan blok bağımlılığı EKSİK: ${pkg}`);
}
const shippedBlocks = written.filter(
  (p) => p.startsWith("blocks/") && p !== "blocks/index.ts",
);
// Kendi blokları: kullanılsın kullanılmasın hepsi blocks/Custom/ altında.
const ozel = ozelBloklar(site);
const expected = [
  ...usedTypes.filter((t) => bundle.BLOCK_FILES[t]).map((t) => bundle.BLOCK_FILES[t]),
  ...[...ozel.keys()].map(ozelBlokDosyasi),
].sort();
if (JSON.stringify(shippedBlocks.sort()) !== JSON.stringify(expected)) {
  bad(`blok dosyaları beklenenle uyuşmuyor:\n      var: ${shippedBlocks}\n      olmalı: ${expected}`);
} else {
  ok(`sadece kullanılan bloklar var (${usedTypes.join(", ")})`);
}
if (ozel.size) {
  const bozuk = [...ozel].filter(([ad, kaynak]) => readFileSync(join(app, ozelBlokDosyasi(ad)), "utf8") !== kaynak);
  if (bozuk.length) bad(`kendi bloğu kaynağından farklı yazılmış: ${bozuk.map(([ad]) => ad).join(", ")}`);
  else ok(`kendi blokları kaynağın aynısı: ${[...ozel.keys()].join(", ")}`);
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
  const beklenenLib = [...(astro ? bundle.SHIPPED_LIB_ASTRO : bundle.SHIPPED_LIB)].sort();
  const libDosyalari = written.filter((p) => p.startsWith("lib/")).sort();
  if (JSON.stringify(libDosyalari) !== JSON.stringify(beklenenLib)) {
    bad(`lib/ dosyaları beklenenle uyuşmuyor:\n      var: ${libDosyalari}\n      olmalı: ${beklenenLib}`);
  } else ok(`lib/ ${libDosyalari.length} dosya, fazlası yok`);
}

// Sitenin işaret ettiği yerel görseller zip'e girmiş mi?
// Girmezse site hatasız derlenir ama görseller 404 verir — sessiz bozulma.
// Denetim DIŞA AKTARILMIŞ site üzerinde: studio'da yüklenen görseller
// kaynakta data URI, çıktıda /images/... yolu.
const { site: disaAktarilan } = externalizeImages(site);
const localAssets = collectLocalAssets(disaAktarilan);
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
  const varMi = (dosya, aciklama) => {
    if (written.includes(dosya)) ok(`${dosya} (${aciklama})`);
    else bad(`${dosya} çıktıda yok — ${aciklama}`);
  };
  for (const [dosya, aciklama] of [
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
    varMi(dosya, aciklama);
  }
  for (const [dosya, sayi] of [
    ["src/pages/[slug].astro", birincilSayisi],
    ...(ikinci
      ? [
          [`src/pages/${ikinci}/index.astro`, 1],
          [`src/pages/${ikinci}/[slug].astro`, ikinciSayisi],
        ]
      : []),
  ]) {
    const gerek = dosya.endsWith("index.astro") || sayi > 1;
    const var_ = written.includes(dosya);
    if (gerek && !var_) bad(`${sayi} sayfa var ama ${dosya} yok`);
    else if (!gerek && var_) bad(`tek sayfada gereksiz ${dosya} var`);
    else ok(gerek ? `${dosya} var` : `tek sayfa, ${dosya} yok`);
  }

  const config = dosyaOku("astro.config.mjs") ?? "";
  if (!/SITE_URL/.test(config)) bad("astro.config.mjs yayın adresini SITE_URL'den okumuyor");
  else ok("yayın adresi .env'deki SITE_URL'den geliyor");
  const sabitli = ["src/pages/sitemap.xml.ts", "src/pages/robots.txt.ts", "src/content.ts"].filter((f) => {
    const icerik = dosyaOku(f);
    return icerik === null || /https:\/\/example\.com/.test(icerik);
  });
  sabitli.forEach((f) => bad(`${f} sabit example.com içeriyor ya da okunamadı`));
  if (!sabitli.length) ok("sitemap/robots/content sabit adres taşımıyor");

  // Fontlar: katalogdaki her font Astro'nun font ayarında, Türkçe harflerle.
  const katalogFontlari = ["heading", "body"].filter((slot) => isCatalogKey(site.tokens?.font?.[slot]));
  const aileSayisi = (config.match(/provider: fontProviders\.google\(\)/g) ?? []).length;
  const latinExt = (config.match(/subsets: \["latin", "latin-ext"\]/g) ?? []).length;
  if (aileSayisi !== katalogFontlari.length) {
    bad(`astro.config.mjs'te ${aileSayisi} font var, ${katalogFontlari.length} bekleniyordu`);
  } else if (latinExt !== aileSayisi) {
    bad("bir fontun subsets'inde latin-ext yok — Türkçe harfler (ğ ş ı İ) yedek fonta düşer");
  } else ok(`${aileSayisi} font, hepsi latin + latin-ext`);
} else {

  const pageTsx = dosyaOku(`${nextGrup}page.tsx`) ?? "";
  // İki dilli sitede ortak kabuk app/kok.tsx; her grubun layout'u onu sarıyor.
  const layoutTsx = dosyaOku(ikinci ? "app/kok.tsx" : "app/layout.tsx") ?? "";
  if (!/metadataBase:\s*new URL\(/.test(layoutTsx)) {
    bad("kök layout'ta metadataBase yok — göreli og:image adresleri çözülemez");
  } else {
    ok("metadataBase kök layout'ta (tüm rotalar devralıyor)");
  }
  if (!written.includes(`${nextGrup}opengraph-image.tsx`)) bad("opengraph-image.tsx çıktıda yok");
  else ok("sosyal medya kartı build'de üretiliyor");
  if (!/themeColor/.test(layoutTsx)) bad("viewport.themeColor kök layout'ta yok");
  else ok("theme-color kök layout'ta (her sayfa devralıyor)");
  if (!/pageBySlug\(""\)/.test(pageTsx)) bad(`${nextGrup}page.tsx ana sayfayı content/site.json'dan okumuyor`);

  // [slug] rotası ve sayfa kartları yalnızca dilde birden çok sayfa varken yazılmalı.
  const klasorler = [[nextGrup, birincilSayisi]];
  if (ikinci) {
    const enGrup = `app/(${ikinci})/${ikinci}/`;
    klasorler.push([enGrup, ikinciSayisi]);
    for (const dosya of ["app/(site)/layout.tsx", `app/(${ikinci})/layout.tsx`, `${enGrup}page.tsx`]) {
      if (written.includes(dosya)) ok(`${dosya} (dilin kök düzeni / ana sayfası)`);
      else bad(`${dosya} çıktıda yok`);
    }
    for (const dosya of ["app/layout.tsx", "app/not-found.tsx"]) {
      if (written.includes(dosya)) bad(`iki dilli sitede ${dosya} olmamalı (kök düzen dil gruplarında)`);
    }
    const enLayout = dosyaOku(`app/(${ikinci})/layout.tsx`) ?? "";
    if (!enLayout.includes(`lang=${JSON.stringify(ikinci)}`)) bad(`app/(${ikinci})/layout.tsx <html lang> değerini vermiyor`);
    else ok(`app/(${ikinci})/layout.tsx <html lang="${ikinci}">`);
  }
  for (const [klasor, sayi] of klasorler) {
    for (const dosya of [`${klasor}[slug]/page.tsx`, `${klasor}[slug]/opengraph-image.tsx`]) {
      const var_ = written.includes(dosya);
      if (sayi > 1 && !var_) bad(`${sayi} sayfa var ama ${dosya} yok`);
      else if (sayi <= 1 && var_) bad(`tek sayfada gereksiz ${dosya} var`);
      else ok(sayi > 1 ? `${sayi} sayfa, ${dosya} var` : `tek sayfa, ${dosya} yok`);
    }
  }

  for (const [dosya, aciklama] of [
    ["app/site-url.ts", "tek kaynak yayın adresi"],
    [".env.example", "örnek ortam dosyası"],
    ["app/manifest.ts", "web manifest"],
    ["app/icon.svg", "site ikonu"],
    ["app/apple-icon.tsx", "apple touch ikonu (PNG)"],
    [ikinci ? "app/global-not-found.tsx" : "app/not-found.tsx", "sitenin dilinde 404 sayfası"],
  ]) {
    if (written.includes(dosya)) ok(`${dosya} (${aciklama})`);
    else bad(`${dosya} çıktıda yok — ${aciklama}`);
  }

  const siteUrl = dosyaOku("app/site-url.ts") ?? "";
  if (!/NEXT_PUBLIC_SITE_URL/.test(siteUrl)) bad("site-url.ts ortam değişkenini okumuyor");
  else ok("yayın adresi NEXT_PUBLIC_SITE_URL'den geliyor");
  const sabitli = ["app/sitemap.ts", "app/robots.ts"].filter((f) => {
    const icerik = dosyaOku(f);
    return icerik === null || /https:\/\/example\.com/.test(icerik);
  });
  sabitli.forEach((f) => bad(`${f} hâlâ sabit example.com içeriyor ya da okunamadı`));
  if (!sabitli.length) ok("sitemap/robots sabit adres taşımıyor");
}

// --- Yinelenen bölüm kimliği -----------------------------------------------

step("bölüm kimliği denetimi");
{
  // Kimlik SAYFA BAŞINA benzersiz olmalı: ortak menüdeki blok her sayfada
  // aynı kimliği taşıyor ve bu doğru.
  const sayac = new Map();
  for (const sayfa of site.pages) {
    for (const n of sayfa.nodes) {
      const a = n.props?.anchorId;
      const k = `${sayfaYolu(sayfa.slug)}#${a}`;
      if (typeof a === "string" && a.trim()) sayac.set(k, (sayac.get(k) ?? 0) + 1);
    }
  }
  const yinelenen = [...sayac].filter(([, n]) => n > 1);
  if (yinelenen.length) {
    // Tarayıcı ilk eşleşmeye gider; ikinci bölüme verilen bağlantılar
    // sessizce yanlış yere düşer.
    yinelenen.forEach(([a, n]) => bad(`aynı bölüm kimliği ${n} blokta: "${a}"`));
  } else {
    ok(`${sayac.size} bölüm kimliğinin hepsi benzersiz`);
  }
}

// --- Gömülü görsel (base64) çıktıya sızmasın -------------------------------

step("gömülü görsel denetimi");

const pageJsonYolu = join(app, "content", "site.json");
const pageJson = readFileSync(pageJsonYolu, "utf8");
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
  const sentetik = {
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
    const { files: sf, assets: sa } = buildProjectFiles(sentetik, bundle, secenek);
    const sentetikJson = sf["content/site.json"];

    if (/data:image\//.test(sentetikJson)) {
      bad("sentetik site: base64 content/site.json'da kaldı");
    } else {
      ok("sentetik site: base64 JSON'dan çıkarıldı");
    }

    const yollar = [...sentetikJson.matchAll(/"(\/images\/[^"]+)"/g)].map((m) => m[1]);
    const eksik = yollar.filter((y) => !sa[`public${y}`]);
    if (!yollar.length) {
      bad("sentetik site: /images/ yolu üretilmedi");
    } else if (eksik.length) {
      bad(`sentetik site: dosyası yazılmayan yol: ${eksik.join(", ")}`);
    } else {
      ok(`${yollar.length} gömülü görsel public/images/ altına yazıldı`);
    }

    // Aynı görsel iki kez gömülüyse tek dosya olmalı. Toplam dört dosya
    // bekleniyor: 1600'lük ana kaynak (iki öğe paylaşıyor) + 400 + 800 +
    // meta.ogImage.
    const cikti = JSON.parse(sentetikJson);
    const [a, b] = cikti.pages[0].nodes[0].props.items.map((i) => i.src);
    const dosyaSayisi = Object.keys(sa).length;
    if (a === b && dosyaSayisi === 4) {
      ok(`aynı görsel tek dosyaya indirgendi (${dosyaSayisi} dosya)`);
    } else {
      bad(`tekilleştirme çalışmadı: ${a} vs ${b}, ${dosyaSayisi} dosya`);
    }

    // srcset basamakları
    const kaynaklar = cikti.pages[0].nodes[0].props.items[0].sources ?? [];
    const bozuk = kaynaklar.filter((k) => !/^\/images\//.test(k.src));
    if (kaynaklar.length !== 3) {
      bad(`srcset basamakları eksik: ${kaynaklar.length}/3`);
    } else if (bozuk.length) {
      bad(`srcset basamağı dosyaya çıkmamış: ${bozuk.map((k) => k.w).join(", ")}`);
    } else {
      ok("srcset basamaklarının üçü de public/images/ altında");
    }

    if (!/^\/images\//.test(String(JSON.parse(sentetikJson).meta.ogImage))) {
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
// README ve yorumlar sitenin dilinde: "tr" ise Türkçe, başka her dilde
// İngilizce. Kod iki dilde de aynı olmalı — "indirdiğin kod studio'da çalışan
// kodun aynısı" iddiası yorumlar çevrilince de ayakta kalmalı. Bu adım zip'i
// iki dilde bellekte üretip karşılaştırıyor; derleme yukarıdaki sitenin
// kendi diliyle yapılıyor.

step("çıktı dili (README ve yorumlar)");
{
  const ts = (await import("typescript")).default;
  const { yorumBirimleri } = await import("./yorumlar.mjs");
  /*
    İkinci dil sitenin dili olamaz. İkinci dil "en" ise İngilizce yorumlu
    çıktı başka bir dille ("fr") üretiliyor: "tr" dışındaki her dil
    İngilizce yorum alıyor, kod aynı kalmalı.
  */
  const yerine = (lang) => (lang === ikinci ? (lang === "fr" ? "es" : "fr") : lang);
  const dilde = (lang) =>
    buildProjectFiles({ ...site, meta: { ...site.meta, lang: yerine(lang) } }, bundle, secenek).files;
  const tr = dilde("tr");
  const en = dilde("en");
  const de = dilde("de");

  // 1. Türkçe çıktıda kopyalanan dosyalar kaynağın bayt bayt aynısı.
  // Kendi blokları kullanıcının kodu: kendi dilinde kalır, burada sayılmaz.
  const kullaniciKodu = (f) => f.startsWith("blocks/Custom/");
  const kopyalar = Object.keys(tr).filter(
    (f) =>
      (f.startsWith("blocks/") && f !== "blocks/index.ts" && !kullaniciKodu(f)) ||
      (f.startsWith("lib/") && bundle.FILES[f]),
  );
  const farkli = kopyalar.filter((f) => tr[f] !== bundle.FILES[f]);
  if (farkli.length) bad(`Türkçe çıktıda kaynaktan farklı dosya: ${farkli.join(", ")}`);
  else ok(`Türkçe çıktı: ${kopyalar.length} blok/lib dosyası kaynağın bayt bayt aynısı`);

  // 2. İngilizce çıktıda yorumsuz kod Türkçeyle aynı. Karşılaştırma kendi
  //    yorum bulucumuzla DEĞİL, TypeScript'in yorumsuz yazıcısıyla: aralık
  //    hesabı bozulsa bile burada yakalanır.
  const yazici = ts.createPrinter({ removeComments: true });
  const yorumsuz = (yol, kod) => {
    if (/\.css$/.test(yol)) return kod.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").trim();
    // .astro: baştaki TypeScript yorumsuz yazılıyor, HTML kısmı olduğu gibi.
    if (/\.astro$/.test(yol)) {
      const m = /^---\n([\s\S]*?)\n---/.exec(kod);
      if (!m) return kod;
      return yorumsuz("on-madde.ts", m[1]) + kod.slice(m.index + m[0].length);
    }
    const tur = yol.endsWith(".tsx") ? ts.ScriptKind.TSX : yol.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.JS;
    return yazici.printFile(ts.createSourceFile(yol, kod, ts.ScriptTarget.Latest, false, tur));
  };
  const kodDosyalari = Object.keys(tr).filter((f) => /\.(tsx?|mjs|css|astro)$/.test(f) && !kullaniciKodu(f));
  const kodFarki = kodDosyalari.filter((f) => yorumsuz(f, tr[f]) !== yorumsuz(f, en[f]));
  if (kodFarki.length) bad(`İngilizce çıktıda yorum dışında değişen kod: ${kodFarki.join(", ")}`);
  else ok(`İngilizce çıktı: ${kodDosyalari.length} kod dosyasında yorumlar dışında fark yok`);

  // 3. İngilizce yorumlarda Türkçe kalmamış. Tırnak içindeki örnekler
  //    ("Menüyü aç" gibi) hariç: onlar yorumun konusu.
  const turkce = /[ğüşıöçĞÜŞİÖÇ]/;
  const kalan = [];
  for (const f of kodDosyalari) {
    for (const b of yorumBirimleri(en[f], f)) {
      if (turkce.test(b.metin.replace(/"[^"\n]*"/g, ""))) kalan.push(`${f}: ${b.metin.split("\n")[0].slice(0, 60)}`);
    }
  }
  if (kalan.length) bad(`İngilizce çıktıda Türkçe yorum kaldı:\n    ${kalan.join("\n    ")}`);
  else ok("İngilizce çıktıda Türkçe yorum yok");

  // 4. README dili, ve tabloda olmayan bir dil ("de") İngilizceye düşüyor.
  if (!/^## Çalıştırma$/m.test(tr["README.md"])) bad("Türkçe README beklenen başlıkları taşımıyor");
  else if (!/^## Running it$/m.test(en["README.md"])) bad("İngilizce README beklenen başlıkları taşımıyor");
  // İki dilli sitede sayfa listesi sayfanın dilini yazıyor ("(de)", "(fr)"): o fark sayılmaz.
  else if (
    de["README.md"].replaceAll(`(${yerine("de")})`, "(?)") !== en["README.md"].replaceAll(`(${yerine("en")})`, "(?)")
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
  bitir();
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
  ...(fontlarAtla ? [/No data found for font family/i] : []),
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
const sayfaHtmlYolu = (slug) =>
  (astro
    ? [join(app, "dist", `${slug || "index"}.html`)]
    : slug
      ? [join(app, `.next/server/app/${slug}.html`)]
      : [join(app, ".next/server/app/index.html"), join(app, ".next/server/app/page.html")]
  ).find(existsSync);
const htmlPath = sayfaHtmlYolu("");

for (const sayfa of site.pages) {
  const sayfaHtml = sayfaHtmlYolu(sayfa.slug);
  // Çok sayfalı sitede her mesaj hangi sayfada olduğunu söylesin.
  const yer = cokSayfa ? `${sayfaYolu(sayfa.slug)}: ` : "";
  // Sayfaya özel ok/bad İLK kullanımdan önce: aşağıdaki "bulunamadı"
  // dalı eskiden bunlara tanımlanmadan çarpıyor (TDZ), betik özetsiz
  // çöküyordu.
  const ok = (msg) => console.log(`  \x1b[32m✓\x1b[0m ${yer}${msg}`);
  const bad = (msg) => {
    console.log(`  \x1b[31m✗\x1b[0m ${yer}${msg}`);
    fail.push(`${yer}${msg}`);
  };
  if (!sayfaHtml) {
    bad("üretilmiş HTML bulunamadı");
    continue;
  }
  const html = readFileSync(sayfaHtml, "utf8");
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
  const GORUNMEZ = new Set([
    "src", "href", "anchorId", "alt", "animation", "icon", "formAction", "logoHref", "number", "prefill",
  ]);
  const topla = (deger, yol, node) => {
    if (Array.isArray(deger)) deger.forEach((d, i) => topla(d, `${yol}[${i}]`, node));
    else if (deger && typeof deger === "object") {
      for (const [k, v] of Object.entries(deger)) {
        if (!GORUNMEZ.has(k) && !/url$/i.test(k)) topla(v, yol ? `${yol}.${k}` : k, node);
      }
    } else if (typeof deger === "string" && deger.length > 12 && !/^(https?:|tel:|mailto:|#|\/)/.test(deger)) {
      // Yazı metni işaretli yazılıyor ("## Başlık", "**kalın**"); sayfada
      // işaretsiz çıkıyor. İlk satırın işaretsiz hali aranıyor.
      texts.push([yol, node.type === "Article" && yol === "body" ? isaretsiz(deger) : deger]);
    }
  };
  for (const node of sayfa.nodes) topla(node.props, "", node);
  // Etiketler ayıklanmış metin: bölünmüş başlık <span>'lara ayrıldığı için
  // ham HTML'de kesintisiz geçmiyor, ama tarayıcı ve tarayıcı botu metni
  // birleştirerek okuyor. Doğru soru "kesintisiz mi" değil, "okunur mu".
  const duzMetin = html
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
    const ilkSatir =
      value
        .split("\n")
        .map((x) => x.trim())
        .find((x) => /[\p{L}\p{N}]/u.test(x)) ?? "";
    const probe = ilkSatir.slice(0, 40).split("&")[0].split("<")[0];
    if (probe && !duzMetin.includes(probe)) {
      bad(`SSR metninde yok (${key}): "${probe}"`);
      missing++;
    }
  }
  if (!missing) ok(`${texts.length} metin alanı SSR metninde okunur`);

  // Arama ve paylaşım: başlık, açıklama, kanonik adres, paylaşım görseli
  // ve noindex. Beklenen değerler studio'nun kullandığı kurallardan
  // (lib/pages-core.mjs) geliyor; şablondaki pageMetadata ayrışırsa düşer.
  {
    const coz = (v) =>
      v
        .replace(/&quot;/g, '"')
        .replace(/&#x27;|&#39;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&");
    const meta = (ad) => {
      const m = new RegExp(`<meta (?:name|property)="${ad}" content="([^"]*)"`).exec(html);
      return m ? coz(m[1]) : null;
    };
    const baslik = /<title>([^<]*)<\/title>/.exec(html);
    const beklenenBaslik = sayfaBasligi(site, sayfa);
    if (!baslik || coz(baslik[1]) !== beklenenBaslik) {
      bad(`<title> beklenen değil: "${baslik ? coz(baslik[1]) : "yok"}" (beklenen "${beklenenBaslik}")`);
    } else ok(`<title> "${beklenenBaslik}"`);
    if (meta("description") !== sayfaAciklamasi(site, sayfa)) {
      bad(`açıklama beklenen değil: "${meta("description")}"`);
    } else ok("açıklama doğru");
    const kanonik = /<link rel="canonical" href="([^"]*)"/.exec(html);
    if (!kanonik || adresYolu(kanonik[1]) !== sayfaYolu(sayfa.slug)) {
      bad(`kanonik adres yanlış: ${kanonik ? kanonik[1] : "yok"}`);
    } else ok(`kanonik adres ${sayfaYolu(sayfa.slug)}`);
    const gorsel = meta("og:image");
    const ozel = sayfaGorseli(site, sayfa);
    const kart = sayfa.slug ? `/${sayfa.slug}/opengraph-image` : "/opengraph-image";
    if (astro) {
      // Astro çıktısı kart çizmiyor: görsel yoksa etiket de yok.
      if (!ozel && gorsel) bad(`görseli olmayan sayfada og:image var: ${gorsel}`);
      else if (ozel && (!gorsel || !gorsel.endsWith(ozel.replace(/^https?:\/\/[^/]+/, "")))) {
        bad(`og:image sayfanın görseli değil: ${gorsel ?? "yok"}`);
      } else ok(ozel ? "og:image sayfanın görseli" : "paylaşım görseli yok, og:image de yok");
    } else if (!gorsel) bad("og:image yok — paylaşılınca görsel çıkmaz");
    else if (ozel && !gorsel.endsWith(ozel.replace(/^https?:\/\/[^/]+/, ""))) {
      bad(`og:image sayfanın görseli değil: ${gorsel}`);
    } else if (!ozel && !adresYolu(gorsel)?.startsWith(kart)) {
      bad(`og:image sayfanın kartı değil: ${gorsel}`);
    } else ok(`og:image ${ozel ? "sayfanın görseli" : "build'de çizilen kart"}`);
    // Next ve Astro aynı paylaşım etiketlerini basmalı.
    const ogUrl = meta("og:url");
    if (!ogUrl || !kanonik || ogUrl !== kanonik[1]) bad(`og:url kanonik adresle aynı değil: ${ogUrl ?? "yok"}`);
    else ok("og:url kanonik adresle aynı");
    if (meta("og:site_name") !== site.meta.title) bad(`og:site_name sitenin adı değil: ${meta("og:site_name") ?? "yok"}`);
    else ok("og:site_name sitenin adı");
    if (gorsel) {
      const altMetni = meta("og:image:alt");
      // Çizilen kartın açıklaması sayfanın adı (dilin ana sayfasında sitenin
      // adı); sayfanın kendi görselininki sayfanın tam başlığı.
      const beklenenAlt = ozel
        ? sayfaBasligi(site, sayfa)
        : dilAnaSayfasiMi(sayfa.slug, site.meta)
          ? site.meta.title
          : sayfa.title;
      if (!altMetni) bad("og:image var ama og:image:alt yok");
      else if (altMetni !== beklenenAlt) bad(`og:image:alt beklenen değil: "${altMetni}" (beklenen "${beklenenAlt}")`);
      else ok("og:image:alt sayfaya ait");
    }
    const robots = meta("robots") ?? "";
    if (sayfa.noindex && !/noindex/.test(robots)) bad("noindex işaretli ama robots meta'sı yok");
    else if (!sayfa.noindex && /noindex/.test(robots)) bad("sayfa arama motorlarından gizlenmiş");
    else if (sayfa.noindex) ok("arama motorlarından gizli (noindex)");
  }

  // JSON-LD: işletme adındaki "</script>" script'i erken kapatmamalı.
  if (ldBekleniyor) {
    // Yazı sayfalarında ikinci bir JSON-LD (BlogPosting) daha var; işletme
    // bilgisi LocalBusiness olanı.
    const hepsi = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    const ld = hepsi.find((m) => m[1].includes("LocalBusiness")) ?? null;
    let ad = null;
    try {
      ad = ld ? JSON.parse(ld[1]).name : null;
    } catch {
      ad = null;
    }
    if (!ld) bad("JSON-LD script'i HTML'de yok");
    else if (html.includes(LD_TUZAK)) bad("JSON-LD kaçışsız: işletme adındaki </script> HTML'e ham düştü");
    else if (!ad || !ad.endsWith(LD_TUZAK)) bad(`JSON-LD ayrıştırılamadı ya da ad bozuk: ${String(ad).slice(0, 80)}`);
    else ok("JSON-LD kaçışlı: </script> içeren işletme adı script'i kapatmıyor");
  }

  // Fontlar next/font ile mi geliyor, CDN'den mi?
  const cdn = /fonts\.googleapis\.com|fonts\.gstatic\.com|@import\s+url\(/i;
  if (cdn.test(html)) bad("fontlar CDN'den çekiliyor — next/font kullanılmalı");
  else ok("font CDN linki yok");

  // Dosya adında birden fazla nokta var: <hash>.p.<hash>.woff2
  const selfHosted =
    html.match(astro ? /\/_astro\/fonts\/[\w.-]+\.woff2?/g : /\/_next\/static\/media\/[\w.-]+\.woff2?/g) ?? [];
  const katalogVar = ["heading", "body"].some((slot) => isCatalogKey(site.tokens?.font?.[slot]));
  if (selfHosted.length) ok(`${selfHosted.length} font dosyası kendi alanından servis ediliyor`);
  else if (fontlarAtla) {
    if (sayfa === site.pages[0]) console.log("  · font dosyaları denetlenmedi (KILN_VERIFY_FONTLAR=atla)");
  }
  // Katalog dışı (sistem) fontta indirilecek dosya yok; bu Next'te de böyle.
  else if (!katalogVar) ok("katalog fontu yok, sistem fontu kullanılıyor");
  else bad("kendi alanından servis edilen font dosyası bulunamadı");

  // JS'siz koruma katmanları duruyor mu?
  if (/classList\.add\("js"\)/.test(html)) ok("js sınıfı satır içi script ile ekleniyor");
  else bad("js sınıfını ekleyen satır içi script yok — JS kapalıyken metin gizli kalabilir");

  // Başlık metni HTML'de TEK KEZ geçmeli.
  // Bölünmüş başlıkta bir ara sr-only kopya + görünür parçalar üretiliyordu
  // ve h1.textContent başlığı çift veriyordu (arama motoru çift okuyor).
  for (const node of sayfa.nodes) {
    const baslik = node.props?.title;
    const anim = node.props?.animation;
    if (typeof baslik !== "string" || !baslik.trim()) continue;
    if (!anim || anim.splitBy === "none" || !anim.splitBy) continue;

    // Parçalanmış başlıkta düz metin aranmaz; kelimelerin tekrar sayısına bakılır.
    const ilkKelime = baslik.trim().split(/\s+/)[0];
    const kacKez = html.split(`>${ilkKelime}<`).length - 1;
    if (kacKez > 1) {
      bad(`bölünmüş başlık HTML'de ${kacKez} kez geçiyor (çift metin): "${ilkKelime}"`);
    } else {
      ok(`bölünmüş başlık tek kez geçiyor ("${ilkKelime}")`);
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
  sayfa.nodes.forEach((n) => walk(n.props));

  const bosAlt = images.filter((img) => !img.alt || !String(img.alt).trim());
  if (bosAlt.length) {
    bad(`${bosAlt.length} görselin alt metni boş: ${bosAlt.map((i) => i.src).join(", ")}`);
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
  const eksik = images.filter(
    (img) => img.alt && !html.includes(`alt="${attrEsc(String(img.alt))}"`),
  );
  for (const img of eksik) bad(`alt metni HTML'de yok: ${img.alt}`);

  // Boş alan = eleman hiç basılmasın. Boş bir <h1> ekran okuyucuda adsız bir
  // başlık, sayfada da görünmez bir boşluk bırakıyordu.
  const bosEleman = [...html.matchAll(/<(h1|h2|h3|p|blockquote|figcaption)\b[^>]*>\s*<\/\1>/g)];
  if (bosEleman.length) {
    bad(`${bosEleman.length} boş metin elemanı: ${bosEleman.map((m) => m[1]).join(", ")}`);
  } else ok("boş metin elemanı yok");
  const bosBag = [...html.matchAll(/<a\b[^>]*>\s*<\/a>/g)];
  if (bosBag.length) bad(`${bosBag.length} boş bağlantı (erişilebilir adı yok)`);

  if (!images.length) ok("sayfada görsel yok");
  else if (!bosAlt.length && !eksik.length) {
    ok(`${images.length} görselin alt metni yerinde`);
  }
}

// ---------------------------------------------------------------------------

// --- Site haritası ----------------------------------------------------------
//
// Her listelenebilir sayfa bir kez; noindex'li sayfalar hiç.

if (ozel.size) {
  step("kendi blokları");
  /*
    Kendi bloğu derlendi mi değil, ÇİZİLDİ mi: kayıt defterine düşmeyen bir
    blok sessizce null döner (lib/render.tsx), build yine yeşil kalır.
    Bloğun düz metin prop'ları sayfanın HTML'inde aranıyor.
  */
  for (const sayfa of site.pages) {
    const dugumler = sayfa.nodes.filter((n) => ozel.has(n.type));
    if (!dugumler.length) continue;
    const yol = sayfaHtmlYolu(sayfa.slug);
    const html = yol ? readFileSync(yol, "utf8") : "";
    for (const n of dugumler) {
      const metinler = Object.values(n.props ?? {}).filter(
        (v) => typeof v === "string" && v.length > 3 && !/[&<>"'/#]/.test(v),
      );
      const eksik = metinler.filter((m) => !html.includes(m));
      if (!metinler.length) ok(`${sayfaYolu(sayfa.slug)}: ${n.type} (metin prop'u yok, atlandı)`);
      else if (eksik.length) bad(`${sayfaYolu(sayfa.slug)}: ${n.type} sayfada çizilmemiş: ${eksik.join(" · ")}`);
      else ok(`${sayfaYolu(sayfa.slug)}: ${n.type} çizilmiş (${metinler.length} metin)`);
    }
  }
}

step("site haritası");
{
  const yol = join(app, astro ? "dist/sitemap.xml" : ".next/server/app/sitemap.xml.body");
  if (!existsSync(yol)) bad("sitemap.xml üretilmemiş");
  else {
    const xml = readFileSync(yol, "utf8");
    const adresler = [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
    const beklenen = site.pages.filter((p) => !p.noindex).map((p) => sayfaYolu(p.slug));
    const eksik = beklenen.filter((y) => !adresler.includes(y));
    const fazla = adresler.filter((y) => !beklenen.includes(y));
    if (eksik.length) bad(`site haritasında eksik sayfa: ${eksik.join(", ")}`);
    if (fazla.length) bad(`site haritasında olmaması gereken adres: ${fazla.join(", ")}`);
    if (!eksik.length && !fazla.length) {
      const gizli = site.pages.length - beklenen.length;
      ok(`site haritası ${beklenen.length} sayfa${gizli ? `, ${gizli} gizli sayfa dışarıda` : ""}`);
    }
  }
  const robotsYol = join(app, astro ? "dist/robots.txt" : ".next/server/app/robots.txt.body");
  if (!existsSync(robotsYol) || !/Sitemap: .*\/sitemap\.xml/.test(readFileSync(robotsYol, "utf8"))) {
    bad("robots.txt site haritasını göstermiyor");
  } else ok("robots.txt site haritasını gösteriyor");
}

// --- Blog -------------------------------------------------------------------
//
// Yazı listesi her yazıyı (sınır varsa ilk N'yi) en yeni üstte ve kendi
// adresine bağlı göstermeli; yazı sayfası tarihini <time> ile, başlığını
// <h1>'de basmalı, "makale" olarak paylaşılmalı ve BlogPosting JSON-LD'si
// taşımalı. Beklenen liste studio'nun kuralıyla burada yeniden kuruluyor.

const tumYazilar = site.pages
  .filter((p) => p.slug && p.post)
  .sort((a, b) => (a.post.date < b.post.date ? 1 : a.post.date > b.post.date ? -1 : 0));
const listeSayfalari = site.pages.filter((p) => p.nodes.some((n) => n.type === "BlogList"));

if (tumYazilar.length || listeSayfalari.length) {
  step("blog");
  const coz = (v) =>
    v
      .replace(/&quot;/g, '"')
      .replace(/&#x27;|&#39;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&");

  for (const sayfa of listeSayfalari) {
    const yol = sayfaHtmlYolu(sayfa.slug);
    if (!yol) continue;
    const html = coz(readFileSync(yol, "utf8"));
    // İki dilli sitede liste yalnızca sayfanın dilindeki yazıları gösteriyor.
    const dil = sayfaDili(sayfa.slug, site.meta);
    const yazilar = tumYazilar.filter((y) => sayfaDili(y.slug, site.meta) === dil);
    for (const liste of sayfa.nodes.filter((n) => n.type === "BlogList")) {
      const sinir = Number(liste.props.limit) > 0 ? Number(liste.props.limit) : yazilar.length;
      const beklenen = yazilar.slice(0, sinir);
      const kacis = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const bul = (y) => html.search(new RegExp(`<a href="/${y.slug}"[^>]*>${kacis(y.title)}</a>`));
      const konumlar = beklenen.map(bul);
      const eksik = beklenen.filter((_, i) => konumlar[i] < 0).map((y) => y.slug);
      const fazla = yazilar.slice(sinir).filter((y) => bul(y) >= 0);
      const sirali = konumlar.every((k, i) => i === 0 || k > konumlar[i - 1]);
      const yer = `${sayfaYolu(sayfa.slug)} (${liste.id})`;
      if (eksik.length) bad(`${yer}: listede olmayan yazı: ${eksik.join(", ")}`);
      else if (fazla.length) bad(`${yer}: sınırın dışındaki yazı listede: ${fazla.map((y) => y.slug).join(", ")}`);
      else if (!sirali) bad(`${yer}: yazılar en yeni üstte sıralı değil`);
      else ok(`${yer}: ${beklenen.length} yazı listede, en yeni üstte`);
    }
  }

  for (const yazi of tumYazilar) {
    const yol = sayfaHtmlYolu(yazi.slug);
    const yer = sayfaYolu(yazi.slug);
    if (!yol) {
      bad(`${yer}: yazının HTML'i yok`);
      continue;
    }
    const html = readFileSync(yol, "utf8");
    const duz = coz(html);
    if (yazi.nodes.some((n) => n.type === "PostHeader")) {
      if (!duz.includes(`<time dateTime="${yazi.post.date}"`) && !duz.includes(`<time datetime="${yazi.post.date}"`)) {
        bad(`${yer}: yayın tarihi <time> ile basılmamış`);
      } else ok(`${yer}: tarih <time datetime="${yazi.post.date}">`);
      const h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(duz);
      if (!h1 || h1[1].replace(/<[^>]+>/g, "") !== yazi.title) bad(`${yer}: <h1> yazının başlığı değil`);
      else ok(`${yer}: <h1> yazının başlığı`);
    }
    if (!/<meta property="og:type" content="article"/.test(html)) bad(`${yer}: og:type "article" değil`);
    else ok(`${yer}: paylaşımda makale, yayın tarihiyle`);
    const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map((m) => {
        try {
          return JSON.parse(m[1]);
        } catch {
          return null;
        }
      })
      .find((j) => j?.["@type"] === "BlogPosting");
    if (!ld) bad(`${yer}: BlogPosting JSON-LD yok`);
    else if (ld.headline !== yazi.title || ld.datePublished !== yazi.post.date) {
      bad(`${yer}: BlogPosting başlığı ya da tarihi yanlış`);
    } else ok(`${yer}: BlogPosting JSON-LD`);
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
  const yollar = new Map(site.pages.map((p) => [sayfaYolu(p.slug), p]));
  const kirik = new Set();
  const disarida = new Set();
  let sayi = 0;
  for (const sayfa of site.pages) {
    const yol = sayfaHtmlYolu(sayfa.slug);
    if (!yol) continue;
    const html = readFileSync(yol, "utf8");
    for (const m of html.matchAll(/<a\b[^>]*\shref="(\/[^"]*)"/g)) {
      const href = m[1].replace(/&amp;/g, "&");
      // Dosyalar (/images/x.webp, /demo/y.pdf) ve Next'in kendi yolları değil.
      if (href.startsWith("//") || href.startsWith("/_next/") || href.startsWith("/_astro/")) continue;
      if (/\.[a-z0-9]{2,5}$/i.test(href.split(/[?#]/)[0])) continue;
      const [adres, capa] = href.split("#");
      const yolKismi = adres.split("?")[0];
      const hedef = yollar.get(yolKismi.replace(/\/$/, "") || "/");
      if (!hedef) {
        disarida.add(yolKismi);
        continue;
      }
      sayi += 1;
      if (capa) {
        const hedefHtml = readFileSync(sayfaHtmlYolu(hedef.slug), "utf8");
        if (!hedefHtml.includes(` id="${capa}"`)) {
          kirik.add(`${sayfaYolu(sayfa.slug)} → ${href} (o sayfada #${capa} yok)`);
        }
      }
    }
  }
  if (kirik.size) [...kirik].forEach((k) => bad(`kırık iç bağlantı: ${k}`));
  else ok(sayi ? `${sayi} iç bağlantı denetlendi, bölümlerin hepsi yerinde` : "sayfalar arası bağlantı yok");
  if (disarida.size) {
    console.log(`  · sitede sayfası olmayan yollar (başka bir uygulama sunmalı): ${[...disarida].join(", ")}`);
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
  const METIN_OZNITELIKLERI = ["aria-label", "aria-roledescription", "aria-description", "title", "placeholder"];
  const kaynaklar = written.filter(
    (f) => (f.startsWith("blocks/") || f.startsWith("lib/")) && /\.tsx?$/.test(f),
  );
  const oku = (f) => readFileSync(join(app, f), "utf8");

  const yorumsuz = (kod) =>
    kod.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

  /**
   * Öznitelik ifadesini SÜSLÜ PARANTEZ EŞLEYEREK çıkarır.
   *
   * Önce regex'le denendi ve kaçırdı: aria-label={`${i + 1}. slayta git`}
   * içindeki ${...} kapanışı ifadeyi erken kesiyor, geriye tek tırnak
   * kalıyor ve dize sayılmıyordu. Tam da yakalaması gereken satırdı.
   */
  const ifadeAl = (kod, acilis) => {
    let derinlik = 0;
    let tirnak = null;
    for (let j = acilis; j < kod.length; j += 1) {
      const c = kod[j];
      if (tirnak) {
        if (c === "\\") j += 1;
        else if (c === tirnak) tirnak = null;
        continue;
      }
      if (c === '"' || c === "'" || c === "`") tirnak = c;
      else if (c === "{") derinlik += 1;
      else if (c === "}") {
        derinlik -= 1;
        if (derinlik === 0) return kod.slice(acilis + 1, j);
      }
    }
    return null;
  };

  // bt(...) çağrılarındaki dizeler sözlük anahtarı — onlar meşru.
  // bt(...) çağrıları ve ${...} ara değerleri meşru: ilki sözlükten geliyor,
  // ikincisi kod (`${items.length}` dize değil, değişken adı).
  const btsiz = (ifade) =>
    ifade.replace(/bt\([\s\S]*?\)/g, "").replace(/\$\{[^}]*\}/g, "");
  const dizeVar = (ifade) => /(["'`])(?:[^"'`\\]|\\.)*[A-Za-z]{2}(?:[^"'`\\]|\\.)*\1/.test(ifade);

  const sabitler = [];
  for (const f of kaynaklar) {
    const kod = yorumsuz(oku(f));
    for (const oz of METIN_OZNITELIKLERI) {
      for (const m of kod.matchAll(new RegExp(`${oz}=(["{])`, "g"))) {
        if (m[1] === '"') {
          const son = kod.indexOf('"', m.index + oz.length + 2);
          sabitler.push(`${f}: ${oz}="${kod.slice(m.index + oz.length + 2, son)}"`);
          continue;
        }
        const ifade = ifadeAl(kod, m.index + oz.length + 1);
        if (ifade !== null && dizeVar(btsiz(ifade))) {
          sabitler.push(`${f}: ${oz}={${ifade.trim().slice(0, 60)}}`);
        }
      }
    }
  }
  if (sabitler.length) {
    bad(`${sabitler.length} sabit metin özniteliği (site diline uymaz):\n    ` + sabitler.join("\n    "));
  } else {
    ok(`${kaynaklar.length} kaynak dosyada sabit metin özniteliği yok`);
  }

  // Basılan HTML gerçekten sitenin dilinde mi? Kaynak temiz olsa bile
  // lang geçilmezse sözlük varsayılana düşer ve kimse fark etmez.
  const btKaynak = written.includes("lib/block-text.ts") ? oku("lib/block-text.ts") : null;
  if (!btKaynak) {
    bad("lib/block-text.ts çıktıda yok");
  } else if (htmlPath) {
    const html = readFileSync(htmlPath, "utf8");
    const diller = {};
    for (const m of btKaynak.matchAll(/^  (\w+): \{$([\s\S]*?)^  \},$/gm)) {
      diller[m[1]] = [...m[2].matchAll(/: "([^"]+)"/g)].map((x) => x[1]);
    }
    const siteDili = (site.meta.lang ?? "en").toLowerCase().split("-")[0];
    const beklenen = diller[siteDili] ?? diller.en;
    const yabanci = Object.entries(diller)
      .filter(([d]) => d !== siteDili && diller[d])
      .flatMap(([d, dizeler]) =>
        dizeler
          // Yer tutuculu dizeler ham haliyle HTML'de görünmez.
          .filter((t) => !t.includes("{") && !beklenen.includes(t))
          .filter((t) => html.includes(`"${t}"`) || html.includes(`>${t}<`))
          .map((t) => `${d}: "${t}"`),
      );
    if (yabanci.length) {
      bad(`HTML'de site dili (${siteDili}) DIŞINDA sözlük dizesi var: ${yabanci.join(", ")}`);
    } else {
      ok(`sözlük dizeleri site diline uyuyor (${siteDili})`);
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

if (ikinci) {
  step("iki dil");
  for (const sayfa of site.pages) {
    const yol = sayfaHtmlYolu(sayfa.slug);
    const yer = sayfaYolu(sayfa.slug);
    if (!yol) {
      bad(`${yer}: HTML bulunamadı`);
      continue;
    }
    const html = readFileSync(yol, "utf8");
    const dil = sayfaDili(sayfa.slug, site.meta);
    const lang = /<html[^>]*\slang="([^"]*)"/.exec(html)?.[1];
    if (lang !== dil) bad(`${yer}: <html lang="${lang ?? ""}"> (beklenen "${dil}")`);
    else ok(`${yer}: <html lang="${dil}">`);

    const alternatifler = [...html.matchAll(/<link rel="alternate" href[Ll]ang="([^"]*)" href="([^"]*)"/g)].map(
      (m) => `${m[1]} ${adresYolu(m[2])}`,
    );
    // Çevirinin adresi; ana sayfanınki "" (boş ama var), yoksa null.
    const es = ceviriEsi(site.pages, sayfa.slug, site.meta);
    const beklenen =
      es !== null
        ? [sayfa.slug, es]
            .map((s) => `${sayfaDili(s, site.meta)} ${sayfaYolu(s)}`)
            .concat(`x-default ${sayfaYolu(ikinciDildeMi(sayfa.slug, ikinci) ? es : sayfa.slug)}`)
            .sort()
        : [];
    if (alternatifler.sort().join(" | ") !== beklenen.join(" | ")) {
      bad(`${yer}: hreflang beklenen değil: ${alternatifler.join(", ") || "yok"} (beklenen ${beklenen.join(", ") || "yok"})`);
    } else ok(`${yer}: ${es !== null ? `hreflang ${beklenen.length} adres` : "çevirisi yok, hreflang yok"}`);

    if (sayfa.nodes.some((n) => n.type === "LanguageSwitch")) {
      // Dil seçicinin bağlantıları hreflang taşıyan <a>'lar (<link>'ler değil).
      const etiketler = [...html.matchAll(/<a [^>]*href[Ll]ang="[^"]*"[^>]*>/g)].map((m) => m[0]);
      const nitelik = (etiket, ad) => new RegExp(`\\s${ad}="([^"]*)"`).exec(etiket)?.[1];
      const baglantilar = etiketler.map((e) => `${nitelik(e, "lang")} ${nitelik(e, "href")}`);
      const istenen = dilBaglantilari(site.pages, sayfa.slug, site.meta).map((d) => `${d.lang} ${d.href}`);
      const acik = etiketler.find((e) => /aria-current="page"/.test(e));
      const acikDil = acik ? nitelik(acik, "lang") : undefined;
      if (baglantilar.join(" | ") !== istenen.join(" | ")) {
        bad(`${yer}: dil seçici bağlantıları ${baglantilar.join(", ") || "yok"} (beklenen ${istenen.join(", ")})`);
      } else if (acikDil !== dil) bad(`${yer}: dil seçicide açık dil "${acikDil ?? ""}" (beklenen "${dil}")`);
      else ok(`${yer}: dil seçici ${istenen.join(", ")}`);
    }
  }

  // Site haritası da sayfanın öteki dildeki hâlini söylüyor.
  const haritaYolu = join(app, astro ? "dist/sitemap.xml" : ".next/server/app/sitemap.xml.body");
  const harita = existsSync(haritaYolu) ? readFileSync(haritaYolu, "utf8") : "";
  const ciftli = site.pages.filter((p) => !p.noindex && ceviriEsi(site.pages, p.slug, site.meta) !== null);
  const satir = (harita.match(/<xhtml:link[^>]*hreflang="/g) ?? []).length;
  if (ciftli.length && !satir) bad("site haritasında hreflang yok");
  else ok(`site haritasında ${satir} hreflang satırı (${ciftli.length} çevrili sayfa)`);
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
const izinli = new Set(["blocks/Carousel/Carousel.tsx"]);
const beklenmeyen = clientFiles.filter((f) => !izinli.has(f));
const libClient = clientFiles.filter((f) => f.startsWith("lib/"));

if (beklenmeyen.length) {
  bad(`beklenmeyen client bileşeni: ${beklenmeyen.join(", ")}`);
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
  const adaTurleri = new Set(clientFiles.flatMap((f) => Object.entries(bundle.BLOCK_FILES).filter(([, y]) => y === f).map(([t]) => t)));
  for (const sayfa of site.pages) {
    const yol = sayfaHtmlYolu(sayfa.slug);
    if (!yol) continue;
    const html = readFileSync(yol, "utf8");
    const adalar = [...html.matchAll(/<astro-island\b[^>]*component-url="([^"]+)"/g)].map((m) => m[1]);
    const beklenen = sayfa.nodes.filter((n) => adaTurleri.has(n.type)).length;
    const yer = sayfaYolu(sayfa.slug);
    if (adalar.length !== beklenen) bad(`${yer}: ${adalar.length} ada var, ${beklenen} bekleniyordu`);
    else if (adalar.some((u) => !existsSync(join(app, "dist", u)))) bad(`${yer}: adanın JavaScript dosyası yok`);
    else if (beklenen) ok(`${yer}: ${beklenen} ada (client:visible), dosyaları yerinde`);
  }
  // Tarayıcı paketinde process.env kalırsa sayfada "process is not defined" atar.
  const jsDir = join(app, "dist/_astro");
  const processli = readdirSync(jsDir).filter(
    (f) => f.endsWith(".js") && /process\.env/.test(readFileSync(join(jsDir, f), "utf8")),
  );
  if (processli.length) bad(`tarayıcı paketinde process.env kalmış: ${processli.join(", ")}`);
  else ok("tarayıcı paketinde process.env yok");
}

bitir();
