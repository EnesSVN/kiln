/**
 * All the landing page's text, in two languages.
 *
 * The page components carry no text: everything is read from here. The
 * `Copy` type guarantees that both languages have the same keys; a key
 * missing in one language breaks the build.
 */
export type Locale = "en" | "tr";

export const STORE = "https://github.com/EnesSVN/kiln";

const en = {
  meta: {
    title: "Kiln: drag and drop, download a clean Next.js repo",
    description:
      "Kiln is an open-source site builder whose output does not look like builder output. Arrange 41 blocks, set a theme, download a plain Next.js or Astro project.",
  },
  nav: {
    how: "How it works",
    features: "Features",
    examples: "Examples",
    docs: "Docs",
    open: "Open editor",
    menu: "Menu",
    langLabel: "Türkçe",
    langShort: "TR",
  },
  hero: {
    eyebrow: "Open source · MIT-0 · No account needed",
    title1: "Build it visually.",
    title2: "Ship code you own.",
    lead:
      "Kiln is a drag-and-drop site builder whose output doesn't look like builder output. Arrange blocks, pick a theme, and download a plain Next.js or Astro project with no Kiln inside.",
    primary: "Open the editor",
    secondary: "View on GitHub",
    note: "Runs in your browser. Nothing to install, nothing to sign up for.",
    shotAlt:
      "The Kiln editor: a woodworking studio site on the canvas, the selected block's fields on the right",
  },
  stats: [
    { value: "41", label: "blocks, from heroes to booking forms" },
    { value: "2", label: "export targets: Next.js and Astro" },
    { value: "0", label: "lines of Kiln in your repo" },
    { value: "0 KB", label: "of JavaScript for animations" },
  ],
  how: {
    kicker: "How it works",
    title: "From a blank page to a repo in three steps",
    steps: [
      {
        title: "Arrange blocks",
        text: "Pick from 41 blocks: heroes, galleries, pricing, booking, blog and more. Drag to reorder and edit text right on the canvas.",
      },
      {
        title: "Make it yours",
        text: "Six colors, two Google fonts, a type scale, corner radius and spacing. Start from one of four themes and change what you like.",
      },
      {
        title: "Download the repo",
        text: "Get a zip with a normal Next.js or Astro project. Run it, push it to GitHub, deploy it anywhere.",
      },
    ],
    flowTitle: "What happens under the hood",
    flow: [
      { title: "Editor", text: "Your site lives in your browser. Images are kept in IndexedDB." },
      { title: "site.json", text: "One file describes every page, block and theme token." },
      { title: "Export", text: "The same block files the editor renders are copied into the zip." },
    ],
    targets: ["Next.js", "Astro"],
  },
  code: {
    kicker: "The output",
    title: "Code, not a runtime",
    lead:
      "The block files you download are the exact files the editor renders. No code generation, no transformation, and a test checks it on every push.",
    points: [
      "Only the blocks and npm packages you used",
      "Every page at its own address, with its own SEO tags",
      "Sitemap, robots.txt, JSON-LD and share images included",
      "Comments and README follow your site's language",
    ],
    tabNext: "Next.js",
    tabAstro: "Astro",
  },
  features: {
    kicker: "Features",
    title: "Everything a small business site needs",
    lead: "No plugins to install. These come with every site.",
    themes: ["Plain", "Warm", "Dark", "Corporate"],
    shared: "Menu, announcement and footer are shared",
    history: ["Now", "10 min ago", "Yesterday, 18:40", "Before \"Start over\""],
    restore: "Restore",
    focus: "Focus point",
    items: {
      pages: {
        title: "Multiple pages",
        text: "Add, rename and reorder pages. The menu, announcement bar and footer stay shared across all of them.",
      },
      languages: {
        title: "Two languages",
        text: "Add a second language and translate each page. Pages are linked with hreflang, in the sitemap too.",
      },
      theme: {
        title: "Theme in one panel",
        text: "Colors, fonts, type scale, radius and density. Every block reads the same tokens.",
      },
      custom: {
        title: "Your own blocks",
        text: "Write a React component in the editor. Its fields appear in the panel; in the repo it becomes blocks/Custom.",
      },
      images: {
        title: "Images that stay files",
        text: "Upload, crop and set a focus point. You get 400, 800 and 1600 px WebP files in public/images.",
      },
      responsive: {
        title: "Responsive by schema",
        text: "Write { base, md, lg } instead of media queries. Blocks fit phones, tablets and desktops on their own.",
      },
      history: {
        title: "Version history",
        text: "Earlier versions are saved as you work. Go back to any of them in one click.",
      },
      roundtrip: {
        title: "Round trip",
        text: "Open the zip you downloaded in the editor again and keep going, images included.",
      },
    },
  },
  examples: {
    kicker: "Examples",
    title: "Built with the same blocks",
    lead: "Four sites made only from Kiln's blocks. Open one in the browser, then open it in the editor.",
    open: "View site",
    items: {
      atolye: { name: "Talaş Atölye", kind: "Woodworking studio", meta: "12 blocks" },
      kepenk: { name: "Demir Kepenk", kind: "Shutter installer", meta: "11 blocks" },
      mimarlik: { name: "Kesit Mimarlık", kind: "Architecture studio", meta: "9 pages, blog" },
      bahce: { name: "Zeytin Bahçe", kind: "Wedding venue", meta: "11 blocks" },
    },
  },
  verify: {
    kicker: "Tested",
    title: "Checked on every push, not just claimed",
    lead:
      "verify:export unpacks the zip, compares every block with the editor's source, installs the project and builds it. The build has to pass with zero warnings. CI runs it on Node 22 and 24.",
    lines: [
      { t: "$ npm run verify:export", c: "text-[var(--tn-fg)]" },
      { t: "" },
      { t: "▸ Building the zip: data/demos/atolye.json", c: "text-[var(--tn-fg)] font-medium" },
      { t: "▸ Checking the output", c: "text-[var(--tn-fg)] font-medium" },
      { t: "  ✓ only the blocks the site uses" },
      { t: "  ✓ no editor files leaked" },
      { t: "  ✓ no base64 in content/site.json" },
      { t: "  ✓ blocks are byte-for-byte the source" },
      { t: "▸ npm run build", c: "text-[var(--tn-fg)] font-medium" },
      { t: "  ✓ build finished" },
      { t: "  ✓ no warnings" },
      { t: "" },
      { t: "ALL PASSED", c: "text-emerald-400 font-semibold" },
    ] as { t: string; c?: string }[],
  },
  faq: {
    title: "Questions",
    items: [
      {
        q: "Is Kiln free?",
        a: "Yes. Kiln is open source under the MIT-0 license, and the code you download is yours to use however you like, with no license notice to keep.",
      },
      {
        q: "Do I need an account or a server?",
        a: "No. The editor runs in your browser and keeps your site there: pages in localStorage, images in IndexedDB.",
      },
      {
        q: "Where can I deploy the site?",
        a: "Anywhere that runs Next.js or serves static files: Vercel, Netlify, Cloudflare or your own server. The Astro output is fully static.",
      },
      {
        q: "Can I add a block of my own?",
        a: "Yes. Write a React component in the editor and use it like the others. In the downloaded project it lives in blocks/Custom.",
      },
      {
        q: "Can I keep editing after I download?",
        a: "Yes. Open the zip, or the content/site.json inside it, in the editor and continue where you left off.",
      },
      {
        q: "What isn't included?",
        a: "Accounts, a CMS, and custom JavaScript or CSS. That's on purpose: the studio stays in your browser and the code you download stays yours.",
      },
    ],
  },
  cta: {
    title: "Build your first page in five minutes.",
    text: "Start from an example or a blank canvas. You can download the code at any point.",
  },
  footer: {
    tagline: "Drag and drop, download a clean Next.js repo.",
    license: "MIT-0 License",
    links: {
      github: "GitHub",
      docs: "Docs",
      changelog: "Changelog",
      examples: "Examples",
    },
  },
};

/**
 * verify:export lines: shortened from the script's output (counts and file
 * lists dropped). The script writes English; the Turkish page shows a
 * translation.
 */
export type Copy = typeof en;

const tr: Copy = {
  meta: {
    title: "Kiln: sürükle bırak, temiz bir Next.js repo'su indir",
    description:
      "Kiln, çıktısı site kurucu çıktısına benzemeyen açık kaynaklı bir site kurucu. 41 bloğu diz, temanı seç, sade bir Next.js ya da Astro projesi indir.",
  },
  nav: {
    how: "Nasıl çalışır",
    features: "Özellikler",
    examples: "Örnekler",
    docs: "Belgeler",
    open: "Editörü aç",
    menu: "Menü",
    langLabel: "English",
    langShort: "EN",
  },
  hero: {
    eyebrow: "Açık kaynak · MIT-0 · Hesap gerekmez",
    title1: "Sürükleyerek kur.",
    title2: "Kodu senin olsun.",
    lead:
      "Kiln, çıktısı site kurucu çıktısına benzemeyen bir sürükle-bırak site kurucu. Blokları dizersin, temanı seçersin ve içinde Kiln'e ait tek satır olmayan sade bir Next.js ya da Astro projesi indirirsin.",
    primary: "Editörü aç",
    secondary: "GitHub'da incele",
    note: "Tarayıcında çalışır. Kurulacak bir şey, açılacak bir hesap yok.",
    shotAlt:
      "Kiln editörü: tuvalde bir ahşap atölyesi sitesi, sağda seçili bloğun alanları",
  },
  stats: [
    { value: "41", label: "blok, hero'dan randevu formuna" },
    { value: "2", label: "çıktı türü: Next.js ve Astro" },
    { value: "0", label: "satır Kiln kodu, senin repo'nda" },
    { value: "0 KB", label: "animasyon için JavaScript" },
  ],
  how: {
    kicker: "Nasıl çalışır",
    title: "Boş sayfadan repo'ya üç adımda",
    steps: [
      {
        title: "Blokları diz",
        text: "Hero, galeri, fiyat, randevu, blog ve dahası: 41 blok arasından seç, sürükleyerek sırala, metni tuvalin üstünde düzenle.",
      },
      {
        title: "Kendine uydur",
        text: "Altı renk, iki Google fontu, yazı ölçeği, köşe yuvarlaklığı ve boşluk. Dört hazır temadan biriyle başla, istediğini değiştir.",
      },
      {
        title: "Repo'yu indir",
        text: "İçinde sıradan bir Next.js ya da Astro projesi olan bir zip al. Çalıştır, GitHub'a gönder, istediğin yerde yayınla.",
      },
    ],
    flowTitle: "Perde arkasında ne oluyor",
    flow: [
      { title: "Editör", text: "Siten tarayıcında durur. Görseller IndexedDB'de saklanır." },
      { title: "site.json", text: "Tek dosya her sayfayı, bloğu ve tema değerini tarif eder." },
      { title: "Dışa aktarma", text: "Editörün çizdiği blok dosyalarının aynısı zip'e kopyalanır." },
    ],
    targets: ["Next.js", "Astro"],
  },
  code: {
    kicker: "Çıktı",
    title: "Çalışma zamanı yok, yalnızca kod",
    lead:
      "İndirdiğin blok dosyaları, editörün çizdiği dosyaların ta kendisi. Kod üretimi yok, dönüştürme yok; bunu her push'ta bir test denetliyor.",
    points: [
      "Yalnızca kullandığın bloklar ve npm paketleri",
      "Her sayfa kendi adresinde, kendi SEO etiketleriyle",
      "Site haritası, robots.txt, JSON-LD ve paylaşım görselleri hazır",
      "Kod yorumları ve README sitenin dilinde",
    ],
    tabNext: "Next.js",
    tabAstro: "Astro",
  },
  features: {
    kicker: "Özellikler",
    title: "Küçük bir işletme sitesinin ihtiyacı olan her şey",
    lead: "Kurulacak eklenti yok. Bunların hepsi her siteyle birlikte geliyor.",
    themes: ["Sade", "Sıcak", "Koyu", "Kurumsal"],
    shared: "Menü, duyuru ve alt bilgi ortak",
    history: ["Şimdi", "10 dk önce", "Dün 18:40", "\"Sıfırdan başla\" öncesi"],
    restore: "Geri dön",
    focus: "Odak noktası",
    items: {
      pages: {
        title: "Çok sayfa",
        text: "Sayfa ekle, adını değiştir, sırala. Üst menü, duyuru şeridi ve alt bilgi bütün sayfalarda ortak.",
      },
      languages: {
        title: "İki dil",
        text: "İkinci bir dil ekle, her sayfayı çevir. Sayfalar hreflang ile, site haritasında da eşlenir.",
      },
      theme: {
        title: "Tek panelde tema",
        text: "Renkler, fontlar, yazı ölçeği, köşe ve yoğunluk. Bütün bloklar aynı değerleri okur.",
      },
      custom: {
        title: "Kendi bloğun",
        text: "Editörde bir React bileşeni yaz. Alanları panelde çıkar, repo'da blocks/Custom altına iner.",
      },
      images: {
        title: "Görseller dosya olarak kalır",
        text: "Yükle, kırp, odak noktası ver. public/images altında 400, 800 ve 1600 px WebP dosyaları alırsın.",
      },
      responsive: {
        title: "Şemadan responsive",
        text: "Media query yerine { base, md, lg } yazarsın. Bloklar telefona, tablete ve masaüstüne kendiliğinden uyar.",
      },
      history: {
        title: "Sürüm geçmişi",
        text: "Çalışırken eski hâller saklanır. Birine tek tıkla geri dönersin.",
      },
      roundtrip: {
        title: "Gidiş dönüş",
        text: "İndirdiğin zip'i editörde yeniden aç ve kaldığın yerden devam et, görseller de gelir.",
      },
    },
  },
  examples: {
    kicker: "Örnekler",
    title: "Aynı bloklarla yapıldı",
    lead: "Yalnızca Kiln'in bloklarıyla yapılmış dört site. Birini tarayıcıda aç, sonra editörde aç.",
    open: "Siteyi aç",
    items: {
      atolye: { name: "Talaş Atölye", kind: "Ahşap atölyesi", meta: "12 blok" },
      kepenk: { name: "Demir Kepenk", kind: "Kepenk montajı", meta: "11 blok" },
      mimarlik: { name: "Kesit Mimarlık", kind: "Mimarlık stüdyosu", meta: "9 sayfa, blog" },
      bahce: { name: "Zeytin Bahçe", kind: "Düğün mekânı", meta: "11 blok" },
    },
  },
  verify: {
    kicker: "Test",
    title: "İddia değil, her push'ta denetleniyor",
    lead:
      "verify:export zip'i açar, her bloğu editördeki kaynakla karşılaştırır, projeyi kurar ve derler. Derleme tek bir uyarı vermeden geçmek zorunda. CI bunu Node 22 ve 24'te çalıştırır.",
    lines: [
      { t: "$ npm run verify:export", c: "text-[var(--tn-fg)]" },
      { t: "" },
      { t: "▸ Zip üretiliyor: data/demos/atolye.json", c: "text-[var(--tn-fg)] font-medium" },
      { t: "▸ Çıktı içeriği denetleniyor", c: "text-[var(--tn-fg)] font-medium" },
      { t: "  ✓ sadece kullanılan bloklar var" },
      { t: "  ✓ studio dosyası sızmamış" },
      { t: "  ✓ content/site.json'da base64 yok" },
      { t: "  ✓ bloklar kaynağın bayt bayt aynısı" },
      { t: "▸ npm run build", c: "text-[var(--tn-fg)] font-medium" },
      { t: "  ✓ build tamamlandı" },
      { t: "  ✓ uyarı yok" },
      { t: "" },
      { t: "HEPSİ GEÇTİ", c: "text-emerald-400 font-semibold" },
    ] as { t: string; c?: string }[],
  },
  faq: {
    title: "Sorular",
    items: [
      {
        q: "Kiln ücretsiz mi?",
        a: "Evet. Kiln MIT-0 lisanslı açık kaynak bir proje; indirdiğin kod senin, lisans notu tutmadan dilediğin gibi kullanırsın.",
      },
      {
        q: "Hesap ya da sunucu gerekiyor mu?",
        a: "Hayır. Editör tarayıcında çalışır ve siteni orada tutar: sayfalar localStorage'da, görseller IndexedDB'de.",
      },
      {
        q: "Siteyi nerede yayınlayabilirim?",
        a: "Next.js çalıştıran ya da statik dosya sunan her yerde: Vercel, Netlify, Cloudflare ya da kendi sunucun. Astro çıktısı tamamen statiktir.",
      },
      {
        q: "Kendi bloğumu ekleyebilir miyim?",
        a: "Evet. Editörde bir React bileşeni yazar, öteki bloklar gibi kullanırsın. İndirilen projede blocks/Custom altında durur.",
      },
      {
        q: "İndirdikten sonra düzenlemeye devam edebilir miyim?",
        a: "Evet. Zip'i ya da içindeki content/site.json'ı editörde aç, kaldığın yerden devam et.",
      },
      {
        q: "Neler yok?",
        a: "Kullanıcı hesabı, CMS, özel JavaScript ya da CSS. Bilerek yok: stüdyo tarayıcında kalıyor, indirdiğin kod senin oluyor.",
      },
    ],
  },
  cta: {
    title: "İlk sayfanı beş dakikada kur.",
    text: "Bir örnekten ya da boş tuvalden başla. Kodu istediğin an indirebilirsin.",
  },
  footer: {
    tagline: "Sürükle bırak, temiz bir Next.js repo'su indir.",
    license: "MIT-0 Lisansı",
    links: {
      github: "GitHub",
      docs: "Belgeler",
      changelog: "Sürüm notları",
      examples: "Örnekler",
    },
  },
};

export const COPY: Record<Locale, Copy> = { en, tr };

/** The language's landing page address. */
export const PATHS: Record<Locale, string> = { en: "/", tr: "/tr" };
