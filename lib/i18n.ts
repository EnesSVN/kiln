import { BLOK_ACIKLAMA as BLOK_BILGI } from "./block-info.mjs";

/**
 * Editör dili. STUDIO'YA AİT — çıktı repo'suna gitmez.
 *
 * Varsayılan İngilizce: Kiln'i deneyen çoğu kişi Türkçe bilmiyor. Demolar
 * Türkçe kalıyor çünkü onların işi gerçek bir işletme sitesi gibi durmak.
 *
 * Üç ayrı sözlük var:
 *   PUCK   — Puck'ın kendi arayüzü (Dictionary API ile veriliyor)
 *   UI     — Kiln'in kendi kabuğu (araç çubuğu, paneller, uyarılar)
 *   ETIKET — blok ve alan etiketleri
 *
 * ETIKET neden Türkçe anahtarlı? puck/*.config.ts dosyalarındaki etiketler
 * olduğu gibi kalsın diye: her dosyayı çeviri anahtarlarıyla doldurmak yerine
 * config ağacı build sırasında geziliyor ve etiketler bu tablodan çevriliyor
 * (bkz. puck/config.tsx · ceviriyleKur). Eksik anahtar sessizce geçmiyor —
 * development'ta konsola düşüyor ve npm run i18n:check ile denetleniyor.
 */

export type Lang = "en" | "tr";
export const LANGS: Lang[] = ["en", "tr"];
export const DEFAULT_LANG: Lang = "en";

export function isLang(v: unknown): v is Lang {
  return v === "en" || v === "tr";
}

/* ------------------------------------------------------ Puck'ın arayüzü */

/** Puck 0.24 Dictionary API. Anahtarlar Puck'ın defaultDictionary'sinden. */
export const PUCK: Record<Lang, Record<string, string>> = {
  en: {},
  tr: {
    "header-undo": "geri al",
    "header-redo": "ileri al",
    "header-toggle-leftsidebar": "Sol paneli aç/kapat",
    "header-toggle-rightsidebar": "Sağ paneli aç/kapat",
    "header-toggle-menubar": "Menü çubuğunu aç/kapat",
    "action-selectparent": "Üst bloğu seç",
    "action-duplicate": "Çoğalt",
    "action-delete": "Sil",
    "action-drag": "Sürükle",
    "label-page": "Sayfa",
    "label-component": "Blok",
    "outline-empty": "Blok yok",
    "outline-item-collapse": "Daralt",
    "outline-item-expand": "Genişlet",
    "outline-header-title": "Yapı",
    "outline-header-collapseall": "Hepsini daralt",
    "outline-item-duplicate": "Çoğalt",
    "outline-item-delete": "Sil",
    "drawer-category-collapse": "{title} — daralt",
    "drawer-category-expand": "{title} — genişlet",
    "drawer-category-other": "Diğer",
    "canvas-noconfig": "{type} için ayar yok",
    "field-readonly": "Salt okunur",
    "field-arrayitem-summary": "{index}. öğe",
    "field-arrayitem-duplicate": "Çoğalt",
    "field-arrayitem-delete": "Sil",
    "viewport-zoom-in": "Yakınlaştır",
    "viewport-zoom-out": "Uzaklaştır",
    "viewport-zoom-auto": "%{zoom} (Oto)",
    "viewport-toggle-menu": "Genişlik menüsü",
    "viewport-switch": "{label} genişliğine geç",
    "viewport-switch-default": "Genişliği değiştir",
    "plugin-blocks": "Bloklar",
    "plugin-outline": "Yapı",
    "plugin-fields": "Ayarlar",
    "plugin-components": "Bloklar",
    "layout-maximize": "büyüt",
    "layout-minimize": "küçült",
    "loader-loading": "yükleniyor",
  },
};

/* ------------------------------------------------------ Kiln'in kabuğu */

const EN = {
  langLabel: "Language",
  download: "Download project",
  downloadFormat: "Project type",
  downloadJson: "Download JSON",
  uploadJson: "Open JSON or zip",
  playAnimation: "Play animations once on the canvas",
  playAnimationShort: "Play animations",
  theme: "Theme",
  pageInfo: "Site settings",
  startOver: "Start over",
  preview: "Preview",
  close: "Close",

  saveIdle: "All changes saved",
  saveDirty: "Unsaved changes",
  saveSavedAt: "Saved at {time}",
  saveFailed: "Not saved",

  loading: "Loading editor…",
  emptyTitle: "Page is empty",
  emptyBody:
    "Drag a block from the Blocks panel on the left, or click one. Most pages start with a header, then a hero.",
  emptyHint: "To start from a finished site, open a demo file with Upload JSON.",

  noSelectionTitle: "No block selected",
  noSelectionBody: "Click a block on the canvas to edit its settings here.",
  noSelectionHint: "Page title, description and language live in {panel} above.",

  drawerHint: "Click: append to page · Drag: drop anywhere",

  clearedTitle: "Page cleared",
  clearedBody: "Pages, blocks and site details cleared; the theme is kept.",
  startOverConfirm:
    "This removes every page and block and clears the site title, description and business details. The theme is kept. Continue?",
  startOverLang: "The site's language also changes to English, the editor's language.",

  h1WarnTitle: "This page has {count} H1 headings.",
  h1WarnBody:
    "Search engines expect a single H1. Keep only one hero block. Export is not blocked.",

  loadedTitle: "Loaded: {title}",
  loadedBody: "{count} blocks",
  loadedPages: "{count} pages",
  siteGone: "This site is no longer saved in this browser",
  customTabHint: "Tab adds an indent. To leave the code area, press Esc and then Tab (or Shift+Tab).",
  siteGoneBody: "It may have been deleted in another tab. Your other sites are in the site menu.",
  importErrorTitle: "Could not open the file",
  importNoPage: "There is no content/site.json or content/page.json in this zip. Pick a project downloaded from Kiln.",
  importBadJson: "The file is not valid JSON.",
  importSchema: "The file does not match the site schema.",
  importUnknownBlocks: "Block types this editor does not have: {types}",
  importImages: "{count} images restored from the zip",
  importMissingTitle: "{count} images could not be found",
  importMissingBody:
    "Only the page content was loaded. Open the project's zip instead of page.json to bring the images back.",
  importCopy: "A site with the same id is already saved, so this one was opened as a copy.",
  exportError: "Could not build the project.",
  exportInvalid: "This site has invalid data, so the project was not built",
  jsonMissingImages: "The JSON was downloaded, but these images are only references in it: they will be missing if the file is opened in another browser.",
  importTooLarge: "The zip is too large to open in the browser.",
  saveErrorTitle: "Not saved",
  unsavedLeaveConfirm: "Your latest changes could not be saved. Leave this site anyway? Those changes will be lost.",

  secondTabTitle: "Kiln is open in another tab",
  secondTabBody:
    "Both tabs write to the same browser storage; the one that saves last wins. Close the other tab, or keep editing in only one of them.",

  metaTitle: "Site settings",
  metaPageTitle: "Site title",
  metaDescription: "Description",
  metaLang: "Language code",
  metaUrl: "Site address",
  metaUrlHint:
    "Where the site will be published. The sitemap, canonical addresses and share cards use it. If empty, the download says example.com.",
  metaUrlInvalid: "Not a valid address. Write only the domain, like https://example.org (no path).",
  metaOg: "Share image (full URL)",
  metaBusiness: "Business (JSON-LD)",
  metaName: "Name",
  metaPhone: "Phone",
  metaAddress: "Address",

  themeTitle: "Theme",
  themePreset: "Preset",
  themeColors: "Colors",
  themeFont: "Typeface",
  themeSize: "Type size",
  themeRadius: "Corner radius",
  themeDensity: "Spacing density",
  themeCustom: "Custom (from JSON)",
  metaSerpTitle: "Search result",

  sites: "Sites",
  sitesTitle: "Switch between saved sites",
  sitesSaved: "{count} saved in this browser",
  siteNew: "+ New site",
  siteRename: "Rename this site…",
  siteRenamePrompt: "Site title (also the name in this list)",
  siteDelete: "Delete {title}",
  siteDeleteConfirm: "Delete “{title}”? This cannot be undone.",
  siteNewTitle: "Untitled site",
  pages: "Pages",
  pagesTitle: "Pages",
  pageCurrent: "Page being edited",
  pageHome: "Home",
  pageAdd: "Add page",
  pageNewTitle: "New page",
  pageTitleLabel: "Page title",
  pageSlugLabel: "Address",
  pageSlugHint: "Lower-case letters, digits and hyphens.",
  pageHomeSlug: "The home page is always at /.",
  pageDescLabel: "Description",
  pageDescHint: "Shown in search results. Empty: the site description is used.",
  pageSeoLegend: "Search and sharing",
  pageSeoTitleLabel: "Search title",
  pageSeoTitleHint: "The title in search results and the browser tab. Empty: the one shown greyed out.",
  pageOgLabel: "Share image (full or /public address)",
  pageOgHint: "Shown when the page is shared. Empty: the site's image, or a card drawn with the page name.",
  pageNoindexLabel: "Hide from search engines",
  pageNoindexHint: "Search engines are asked not to list it, and it stays out of the sitemap. Links to it still work.",
  pagePostLabel: "Blog post",
  pagePostHint: "Listed by the Blog posts block. Its title is the page name, its summary the description.",
  pagePostDate: "Publication date",
  pagePostBadge: "post",
  postHeaderNotPost: "Post header shows only on blog posts. Mark this page as a blog post in the Pages panel.",
  pageAddToMenu: "Add a link to the top menu",
  pageCreate: "Add",
  pageSave: "Save",
  pageCancel: "Cancel",
  pageEdit: "Edit",
  pageEditing: "Editing",
  pageDelete: "Delete page",
  pageDeleteConfirm: "Delete the page “{title}” and its blocks?",
  pageDeleteConfirmLinks: "Delete the page “{title}” and its blocks? {count} links to it are removed too.",
  pageMoveUp: "Move up",
  pageMoveDown: "Move down",
  pageSharedNote:
    "The top menu, announcement bar and footer are the same on every page: change them on one page and every page follows.",
  pageSlugEmpty: "Write an address.",
  pageSlugInvalid: "Use only lower-case letters, digits and single hyphens.",
  pageSlugReserved: "This address is used by the site itself. Pick another one.",
  pageSlugTaken: "Another page already uses this address.",
  schemaRoot: "(root)",
  schemaNone: "none",
  schemaDate: "date must be YYYY-MM-DD",
  schemaHomeCount: 'the home page (slug "") appears {count} times; it must appear once',
  schemaCustomName: "a name that starts with a capital letter and has only letters and digits",
  schemaCustomBuiltin: "same name as a Kiln block: {name}",
  schemaCustomTwice: "the same name twice: {name}",
  schemaCustomMismatch: "the name in the code ({source}) is not the saved name ({name})",
  pageBlocks: "{count} blocks",


  lockBlock: "Lock this block",
  unlockBlock: "Locked — click to unlock",

  metaBusinessHint:
    "Filling this in adds LocalBusiness markup to the page. Nothing is emitted if the name is empty.",
  metaBusinessNoName: "Add the business name: without it, the phone, address and coordinates aren't published.",
  metaGeo: "Coordinates (optional)",
  metaGeoHint: "Leave both empty to omit coordinates from the markup.",
  metaLat: "Latitude",
  metaLng: "Longitude",
  metaGeoInvalid: "Enter both, or leave both empty. Latitude −90…90, longitude −180…180.",
  metaTooLong: "cut off in search results",
  brokenRecordTitle: "Your saved site could not be read",
  brokenRecordDownload: "Download it as JSON",
  brokenRecordRepair: "Repair and open",
  brokenStoreBody: "The saved sites could not be read. Nothing was deleted: download the raw data to keep a copy. Kiln backs it up before saving anything new.",
  repairedTitle: "Site repaired and opened",
  repairFailed: "This site could not be repaired automatically. Download it as JSON to keep a copy.",
  repairDefault: "{path}: reset to its default",
  repairSlug: "{path}: given a new address",
  repairDeleted: "{path}: removed",
  repairRemoved: "{path}: item removed",
  importRepaired: "{count} problems repaired: {list}",
  deadLinkTitle: "{count} link goes nowhere",
  formNowhereTitle: "{count} contact form has nowhere to send messages",
  formNowhereBody:
    "The form is hidden on the site until you fill in “Form submit URL” or an email address in the Contact block.",
  incompleteTitle: "{count} block is not fully shown on the site",
  incompleteNewsletter: "the form is hidden until you enter the newsletter service’s form address",
  incompleteWhatsApp: "the button is hidden until the number includes the country code (+90 …)",
  incompleteCountdown: "the counter is hidden until the date is a real day (YYYY-MM-DD) and the time is HH:MM",
  storageQuota: "Browser storage is full ({mb} MB). Your last change was NOT saved. Uploaded images are stored in the browser with the site — remove large images or link them by URL. Use “Download JSON” first so you do not lose your work.",
  storageDenied: "Could not save the site. The browser may be blocking storage.",
  storageDeleteFailed: "Could not delete the site.",
  storageCorrupt: "The saved sites could not be read and a backup could not be made, so nothing was saved.",
  imagesMissingTitle: "{count} images could not be loaded",
  imagesMissingBody:
    "The site refers to images that are no longer in this browser's storage (site data may have been cleared). Upload them again or remove them; the project download stays blocked until then.",
  siteUntitled: "Untitled site",
  previewsTitle: "Demos",
  backToEditor: "Back to the editor",
  blockCount: "{count} blocks",
  previewEmptyTitle: "Nothing to preview yet",
  previewEmptyBody: "This page shows the site you are editing. Add a block in the editor and come back.",
  openEditor: "Open the editor",
  emptyDemoLabel: "Or load a finished demo:",

  themeColorBg: "Background",
  themeColorFg: "Text",
  themeColorMuted: "Secondary text",
  themeColorPrimary: "Accent",
  themeColorPrimaryFg: "On accent",
  themeColorBorder: "Line",
  themeHeadingFont: "Headings",
  themeBodyFont: "Body text",
  themeScaleHint: "Upper limit for headings. Shrinks proportionally on small screens.",
  themeH1: "Heading 1",
  themeH2: "Heading 2",
  themeH3: "Heading 3",
  themeBody: "Body",
  themeDensityCompact: "Compact",
  themeDensityNormal: "Normal",
  themeDensityWide: "Wide",
  presetSade: "Plain",
  presetSicak: "Warm",
  presetKoyu: "Dark",
  presetKurumsal: "Corporate",
  themeHintBg: "The page ground",
  themeHintFg: "Main text colour",
  themeHintMuted: "Descriptions",
  themeHintPrimary: "Buttons, links",
  themeHintPrimaryFg: "Text on buttons",
  themeHintBorder: "Borders",
  themeColorInvalid: "Use #rgb or #rrggbb. Not saved yet.",
  customBlocks: "Your blocks",
  customPanelIntro:
    "Write a React component and use it like any other block. It is saved with the site and becomes blocks/Custom/<Name>.tsx in the downloaded project.",
  customNew: "+ New block",
  customOpenFile: "Open a .tsx file",
  customSave: "Save block",
  customDelete: "Delete",
  customEmpty: "No blocks of your own yet.",
  customSaved: "{name} is saved. It is in the “Your blocks” group of the block list.",
  customUsed: "used {count}×",
  customUnused: "not on any page",
  customDeleteConfirm: "Delete {name}? It is also removed from {count} places on the site.",
  customErrorsTitle: "This block could not be saved",
  customWarningsTitle: "Saved. Kiln's own blocks also follow these:",
  customLine: "line {line}",
  customBrokenCanvas: "{name} has an error. Open “Your blocks” to fix it; its content on this page is kept.",
  customRenderError: "{name} failed while drawing:",
  customSafeTitle: "Your blocks were paused",
  customSafeBody:
    "The editor did not finish opening last time while drawing them, so they are not drawn now. Their content on the page is kept.",
  customSafeAction: "Draw them anyway",
  customSuspendedCanvas: "{name} is paused so the editor stays usable. Its content on this page is kept.",
  customBrokenTitle: "{count} of your blocks have errors",
  customBrokenBody: "They stay on the page but cannot be drawn or downloaded until fixed in “Your blocks”.",
  customImportConfirm:
    "This file contains code blocks ({names}). Their code runs in your browser as soon as the site opens in the editor, with the same access as Kiln itself: it can read and change your other saved sites. If you download the project, it also runs on your computer during npm run build. Open it only if you trust where it came from.",
  customHelp:
    "Imports allowed: react, @/lib/Reveal, @/lib/SplitText, @/lib/Media, @/lib/responsive, @/lib/styles, @/lib/block-text, @/lib/types. Field types: text, textarea, number, select, radio, image, link, array, object.",
  ozel_cokBuyuk: "The block is longer than {detail} characters.",
  ozel_adYok: "Name the block with `export default function Name`.",
  ozel_adBicimi: "“{detail}” is not a valid name: start with a capital letter, then letters and digits only.",
  ozel_adYerlesik: "“{detail}” is already one of Kiln's blocks. Pick another name.",
  ozel_adCakisiyor: "You already have a block named “{detail}”.",
  ozel_cokFazla: "A site can have at most {detail} blocks of its own.",
  ozel_useClient: "“{detail}” is not allowed: blocks are drawn on the server in the downloaded project.",
  ozel_importYasak: "“{detail}” cannot be imported (see the list below).",
  ozel_respBicimi: "Write resp() as resp(propName, \"prefix\").",
  ozel_tipYok: "Give the props a type, e.g. ({ title }: { title: string }). The downloaded project is strict TypeScript and would not build.",
  ozel_sozdizimi: "{detail}",
  ozel_calismadi: "The code threw an error: {detail}",
  ozel_yuklenemedi: "The block compiler could not load ({detail}). Reload the page to try again.",
  ozel_alanlarNesneDegil: "`fields` must be an object.",
  ozel_alanAdiAyrilmis: "“{detail}” is a reserved field name.",
  ozel_alanTuru: "Unknown field type ({detail}).",
  ozel_alanSecenek: "“{detail}” needs options.",
  ozel_alanAlt: "“{detail}” needs its arrayFields or objectFields.",
  ozel_varsayilanNesneDegil: "`defaultProps` must be an object.",
  ozel_sabitRenk: "Fixed colour {detail}: use var(--c-…) so the block follows the theme.",
  ozel_imgAlt: "<img> has no alt text.",
  ozel_imgLazy: "<img> has no loading=\"lazy\".",
  ozel_revealYok: "Wrap the content in <Reveal anim={animation}> so the animation setting works.",
} as const;

export type UIKey = keyof typeof EN;

const TR: Record<UIKey, string> = {
  langLabel: "Dil",
  download: "Projeyi indir",
  downloadFormat: "Proje türü",
  downloadJson: "JSON indir",
  uploadJson: "JSON ya da zip aç",
  playAnimation: "Tuvalde animasyonları bir kez oynat",
  playAnimationShort: "Animasyonu oynat",
  theme: "Tema",
  pageInfo: "Site bilgileri",
  startOver: "Sıfırdan başla",
  preview: "Önizleme",
  close: "Kapat",

  saveIdle: "Tüm değişiklikler kaydedildi",
  saveDirty: "Kaydedilmemiş değişiklik",
  saveSavedAt: "{time}'de kaydedildi",
  saveFailed: "Kaydedilmedi",

  loading: "Editör yükleniyor…",
  emptyTitle: "Sayfa boş",
  emptyBody:
    "Soldaki Bloklar panelinden bir blok sürükleyin ya da üstüne tıklayın. Genelde bir başlık bloğuyla başlanır, sonra hero eklenir.",
  emptyHint: "Hazır bir siteyle başlamak isterseniz JSON yükle ile bir demo dosyası açabilirsiniz.",

  noSelectionTitle: "Blok seçili değil",
  noSelectionBody: "Tuvalde bir bloğa tıklayın; ayarları burada açılır.",
  noSelectionHint: "Sayfa başlığı, açıklaması ve dili üstteki {panel} panelinde.",

  drawerHint: "Tıkla: sayfanın sonuna ekle · Sürükle: istediğin yere bırak",

  clearedTitle: "Sayfa temizlendi",
  clearedBody: "Sayfalar, bloklar ve site bilgileri temizlendi; tema korundu.",
  startOverConfirm:
    "Tüm sayfalar ve bloklar silinecek; site başlığı, açıklaması ve işletme bilgileri temizlenecek. Tema korunur. Devam edilsin mi?",
  startOverLang: "Sitenin dili de arayüzün dili olan Türkçe olur.",

  h1WarnTitle: "Sayfada {count} adet H1 başlığı var.",
  h1WarnBody:
    "Arama motorları sayfada tek H1 bekler. Hero bloklarından yalnızca birini bırakın. Dışa aktarma engellenmiyor.",

  loadedTitle: "Yüklendi: {title}",
  loadedBody: "{count} blok",
  loadedPages: "{count} sayfa",
  siteGone: "Bu site artık bu tarayıcıda kayıtlı değil",
  customTabHint: "Tab girinti ekler. Kod alanından çıkmak için Esc'ye, sonra Tab'a basın (ya da Shift+Tab).",
  siteGoneBody: "Başka bir sekmede silinmiş olabilir. Diğer siteleriniz site menüsünde.",
  importErrorTitle: "Dosya açılamadı",
  importNoPage: "Bu zip'te content/site.json ya da content/page.json yok. Kiln'den indirilmiş bir proje seçin.",
  importBadJson: "Dosya geçerli bir JSON değil.",
  importSchema: "Dosya site şemasına uymuyor.",
  importUnknownBlocks: "Bu editörde olmayan blok tipleri: {types}",
  importImages: "Zip'ten {count} görsel geri alındı",
  importMissingTitle: "{count} görsel bulunamadı",
  importMissingBody:
    "Yalnızca sayfa içeriği yüklendi. Görselleri geri almak için page.json yerine projenin zip'ini açın.",
  importCopy: "Aynı kimlikte kayıtlı bir site var; bu site kopya olarak açıldı.",
  exportError: "Proje üretilemedi.",
  exportInvalid: "Sitede geçersiz veri var, bu yüzden proje üretilmedi",
  jsonMissingImages: "JSON indirildi, ama bu görseller dosyada yalnızca başvuru olarak duruyor: dosya başka bir tarayıcıda açılırsa görünmeyecekler.",
  importTooLarge: "Zip tarayıcıda açılamayacak kadar büyük.",
  saveErrorTitle: "Kaydedilemedi",
  unsavedLeaveConfirm: "Son değişikliklerin kaydedilemedi. Yine de bu siteden çıkılsın mı? O değişiklikler kaybolur.",

  secondTabTitle: "Kiln başka bir sekmede de açık",
  secondTabBody:
    "İki sekme aynı tarayıcı deposuna yazıyor; en son kaydeden kazanır. Diğer sekmeyi kapatın ya da düzenlemeyi tek sekmede sürdürün.",

  metaTitle: "Site bilgileri",
  metaPageTitle: "Site başlığı",
  metaDescription: "Açıklama",
  metaLang: "Dil kodu",
  metaUrl: "Site adresi",
  metaUrlHint:
    "Sitenin yayınlanacağı adres. Site haritası, kanonik adresler ve paylaşım kartları bunu kullanır. Boşsa indirilen projede example.com yazar.",
  metaUrlInvalid: "Geçerli bir adres değil. Yalnızca alan adını yazın, örneğin https://ornek.com (yol olmadan).",
  metaOg: "Paylaşım görseli (tam adres)",
  metaBusiness: "İşletme (JSON-LD)",
  metaName: "İsim",
  metaPhone: "Telefon",
  metaAddress: "Adres",

  themeTitle: "Tema",
  themePreset: "Hazır tema",
  themeColors: "Renkler",
  themeFont: "Yazı tipi",
  themeSize: "Yazı boyutu",
  themeRadius: "Köşe yuvarlaklığı",
  themeDensity: "Boşluk yoğunluğu",
  themeCustom: "Özel (JSON'dan)",
  metaSerpTitle: "Arama sonucu",

  sites: "Siteler",
  sitesTitle: "Kayıtlı siteler arasında geçiş",
  sitesSaved: "Bu tarayıcıda {count} kayıt",
  siteNew: "+ Yeni site",
  siteRename: "Bu siteyi yeniden adlandır…",
  siteRenamePrompt: "Site başlığı (listede görünen ad da bu)",
  siteDelete: "{title} kaydını sil",
  siteDeleteConfirm: "“{title}” silinsin mi? Geri alınamaz.",
  siteNewTitle: "Adsız site",
  pages: "Sayfalar",
  pagesTitle: "Sayfalar",
  pageCurrent: "Düzenlenen sayfa",
  pageHome: "Ana sayfa",
  pageAdd: "Sayfa ekle",
  pageNewTitle: "Yeni sayfa",
  pageTitleLabel: "Sayfa başlığı",
  pageSlugLabel: "Adres",
  pageSlugHint: "Küçük harf, rakam ve tire.",
  pageHomeSlug: "Ana sayfanın adresi her zaman /.",
  pageDescLabel: "Açıklama",
  pageDescHint: "Arama sonuçlarında görünür. Boşsa site açıklaması kullanılır.",
  pageSeoLegend: "Arama ve paylaşım",
  pageSeoTitleLabel: "Arama başlığı",
  pageSeoTitleHint: "Arama sonucunda ve tarayıcı sekmesinde görünen başlık. Boşsa soluk yazılan kullanılır.",
  pageOgLabel: "Paylaşım görseli (tam adres ya da /public yolu)",
  pageOgHint: "Sayfa paylaşılınca görünür. Boşsa sitenin görseli, o da yoksa sayfanın adıyla çizilen kart.",
  pageNoindexLabel: "Arama motorlarından gizle",
  pageNoindexHint: "Arama motorlarından listelememeleri istenir, site haritasına da girmez. Bağlantıları yine çalışır.",
  pagePostLabel: "Blog yazısı",
  pagePostHint: "Blog yazıları bloğunda listelenir. Başlığı sayfanın adı, özeti açıklaması.",
  pagePostDate: "Yayın tarihi",
  pagePostBadge: "yazı",
  postHeaderNotPost: "Yazı başlığı yalnızca blog yazılarında görünür. Bu sayfayı Sayfalar panelinden blog yazısı yapın.",
  pageAddToMenu: "Üst menüye bağlantı ekle",
  pageCreate: "Ekle",
  pageSave: "Kaydet",
  pageCancel: "Vazgeç",
  pageEdit: "Düzenle",
  pageEditing: "Düzenleniyor",
  pageDelete: "Sayfayı sil",
  pageDeleteConfirm: "“{title}” sayfası ve blokları silinsin mi?",
  pageDeleteConfirmLinks: "“{title}” sayfası ve blokları silinsin mi? Ona giden {count} bağlantı da kaldırılacak.",
  pageMoveUp: "Yukarı taşı",
  pageMoveDown: "Aşağı taşı",
  pageSharedNote:
    "Üst menü, duyuru şeridi ve alt bilgi her sayfada aynı: birinde değiştirince hepsi değişir.",
  pageSlugEmpty: "Bir adres yazın.",
  pageSlugInvalid: "Yalnızca küçük harf, rakam ve tek tire kullanın.",
  pageSlugReserved: "Bu adresi sitenin kendisi kullanıyor. Başka bir adres seçin.",
  pageSlugTaken: "Bu adresi başka bir sayfa kullanıyor.",
  schemaRoot: "(kök)",
  schemaNone: "yok",
  schemaDate: "tarih YYYY-AA-GG olmalı",
  schemaHomeCount: 'ana sayfa (slug "") {count} kez var, 1 olmalı',
  schemaCustomName: "büyük harfle başlayan, harf ve rakamdan oluşan ad",
  schemaCustomBuiltin: "Kiln'in kendi bloğuyla aynı ad: {name}",
  schemaCustomTwice: "aynı ad iki kez: {name}",
  schemaCustomMismatch: "koddaki ad ({source}) kayıttaki adla ({name}) aynı değil",
  pageBlocks: "{count} blok",


  lockBlock: "Bu bloğu kilitle",
  unlockBlock: "Kilitli — açmak için tıklayın",

  metaBusinessHint:
    "Doldurulursa sayfaya LocalBusiness işaretlemesi eklenir. Ad boşsa hiç basılmaz.",
  metaBusinessNoName: "İşletme adını yazın: ad olmadan telefon, adres ve koordinat yayınlanmaz.",
  metaGeo: "Koordinat (isteğe bağlı)",
  metaGeoHint: "İkisini de boş bırakırsanız işaretlemeye koordinat girmez.",
  metaLat: "Enlem",
  metaLng: "Boylam",
  metaGeoInvalid: "İkisini de girin ya da ikisini de boş bırakın. Enlem −90…90, boylam −180…180.",
  metaTooLong: "arama sonucunda kesilir",
  brokenRecordTitle: "Kayıtlı siteniz okunamadı",
  brokenRecordDownload: "JSON olarak indir",
  brokenRecordRepair: "Onar ve aç",
  brokenStoreBody: "Kayıtlı siteler okunamadı. Hiçbir şey silinmedi: bir kopyasını saklamak için ham veriyi indirin. Kiln yeni bir şey kaydetmeden önce bunu yedekliyor.",
  repairedTitle: "Site onarıldı ve açıldı",
  repairFailed: "Bu site kendiliğinden onarılamadı. Bir kopyasını saklamak için JSON olarak indirin.",
  repairDefault: "{path}: varsayılana döndü",
  repairSlug: "{path}: yeni adres verildi",
  repairDeleted: "{path}: silindi",
  repairRemoved: "{path}: öğe kaldırıldı",
  importRepaired: "{count} sorun onarıldı: {list}",
  deadLinkTitle: "{count} bağlantı hiçbir yere gitmiyor",
  formNowhereTitle: "{count} iletişim formunun mesajları gidecek yeri yok",
  formNowhereBody:
    "İletişim bloğunda “Form gönderim adresi” ya da bir e-posta girene kadar form sitede gösterilmiyor.",
  incompleteTitle: "{count} blok sitede tam görünmüyor",
  incompleteNewsletter: "bülten servisinin form adresini girene kadar form gösterilmiyor",
  incompleteWhatsApp: "numara ülke koduyla (+90 …) yazılana kadar düğme gösterilmiyor",
  incompleteCountdown: "tarih takvimde olan bir gün (YYYY-AA-GG), saat SS:DD olana kadar sayaç gösterilmiyor",
  storageQuota: "Tarayıcı depolama alanı doldu ({mb} MB). Son değişiklik KAYDEDİLMEDİ. Yüklediğiniz görseller siteyle birlikte tarayıcıda saklanıyor; büyük görselleri kaldırın ya da adresle bağlayın. Çalışmanızı kaybetmemek için önce “JSON indir” deyin.",
  storageDenied: "Site kaydedilemedi. Tarayıcı depolamaya izin vermiyor olabilir.",
  storageDeleteFailed: "Kayıt silinemedi.",
  storageCorrupt: "Kayıtlı siteler okunamadı ve yedeklenemedi, bu yüzden hiçbir şey kaydedilmedi.",
  imagesMissingTitle: "{count} görsel yüklenemedi",
  imagesMissingBody:
    "Site, bu tarayıcının deposunda artık bulunmayan görsellere işaret ediyor (site verileri temizlenmiş olabilir). Görselleri yeniden yükleyin ya da kaldırın; o zamana kadar proje indirilemez.",
  siteUntitled: "Adsız site",
  previewsTitle: "Demolar",
  backToEditor: "Editöre dön",
  blockCount: "{count} blok",
  previewEmptyTitle: "Henüz önizlenecek bir şey yok",
  previewEmptyBody: "Bu sayfa üzerinde çalıştığınız siteyi gösterir. Editörde bir blok ekleyip geri gelin.",
  openEditor: "Editörü aç",
  emptyDemoLabel: "Ya da bitmiş bir demo yükleyin:",

  themeColorBg: "Arka plan",
  themeColorFg: "Metin",
  themeColorMuted: "İkincil metin",
  themeColorPrimary: "Vurgu",
  themeColorPrimaryFg: "Vurgu üstü",
  themeColorBorder: "Çizgi",
  themeHeadingFont: "Başlıklar",
  themeBodyFont: "Gövde metni",
  themeScaleHint: "Başlıklar için üst sınır. Küçük ekranda orantılı küçülür.",
  themeH1: "Başlık 1",
  themeH2: "Başlık 2",
  themeH3: "Başlık 3",
  themeBody: "Gövde",
  themeDensityCompact: "Kompakt",
  themeDensityNormal: "Normal",
  themeDensityWide: "Geniş",
  presetSade: "Sade",
  presetSicak: "Sıcak",
  presetKoyu: "Koyu",
  presetKurumsal: "Kurumsal",
  themeHintBg: "Sayfanın zemini",
  themeHintFg: "Ana yazı rengi",
  themeHintMuted: "Açıklamalar",
  themeHintPrimary: "Butonlar, linkler",
  themeHintPrimaryFg: "Buton yazısı",
  themeHintBorder: "Kenarlıklar",
  themeColorInvalid: "#rgb ya da #rrggbb yazın. Henüz kaydedilmedi.",
  customBlocks: "Kendi blokların",
  customPanelIntro:
    "Bir React bileşeni yaz, öteki bloklar gibi kullan. Siteyle birlikte kaydedilir; indirilen projede blocks/Custom/<Ad>.tsx olur.",
  customNew: "+ Yeni blok",
  customOpenFile: ".tsx dosyası aç",
  customSave: "Bloğu kaydet",
  customDelete: "Sil",
  customEmpty: "Henüz kendi bloğun yok.",
  customSaved: "{name} kaydedildi. Blok listesinde “Kendi blokların” grubunda.",
  customUsed: "{count} kez kullanılıyor",
  customUnused: "hiçbir sayfada yok",
  customDeleteConfirm: "{name} silinsin mi? Sitede {count} yerden de kaldırılacak.",
  customErrorsTitle: "Bu blok kaydedilemedi",
  customWarningsTitle: "Kaydedildi. Kiln'in kendi blokları bunlara da uyuyor:",
  customLine: "{line}. satır",
  customBrokenCanvas: "{name} bloğunda hata var. Düzeltmek için “Kendi blokların” panelini aç; bu sayfadaki içeriği duruyor.",
  customRenderError: "{name} çizilirken hata verdi:",
  customSafeTitle: "Kendi blokların bekletiliyor",
  customSafeBody:
    "Editör son açılışta bu blokları çizerken açılmayı bitiremedi, o yüzden şimdi çizilmiyorlar. Sayfadaki içerikleri duruyor.",
  customSafeAction: "Yine de çiz",
  customSuspendedCanvas: "{name} editör kullanılabilir kalsın diye bekletiliyor. Bu sayfadaki içeriği duruyor.",
  customBrokenTitle: "{count} kendi bloğunda hata var",
  customBrokenBody: "Sayfada duruyorlar ama “Kendi blokların” panelinden düzeltilene kadar çizilemez ve indirilemezler.",
  customImportConfirm:
    "Bu dosyada kod blokları var ({names}). Site editörde açılır açılmaz kodları tarayıcında Kiln'le aynı yetkiyle çalışır: kayıtlı öteki sitelerini okuyup değiştirebilir. Projeyi indirirsen npm run build sırasında bilgisayarında da çalışır. Yalnızca nereden geldiğine güveniyorsan aç.",
  customHelp:
    "İzin verilen importlar: react, @/lib/Reveal, @/lib/SplitText, @/lib/Media, @/lib/responsive, @/lib/styles, @/lib/block-text, @/lib/types. Alan türleri: text, textarea, number, select, radio, image, link, array, object.",
  ozel_cokBuyuk: "Blok {detail} karakterden uzun.",
  ozel_adYok: "Bloğa `export default function Ad` ile ad ver.",
  ozel_adBicimi: "“{detail}” geçerli bir ad değil: büyük harfle başlasın, yalnızca harf ve rakam olsun.",
  ozel_adYerlesik: "“{detail}” zaten Kiln'in bir bloğu. Başka bir ad seç.",
  ozel_adCakisiyor: "“{detail}” adında bir bloğun zaten var.",
  ozel_cokFazla: "Bir sitede en çok {detail} kendi bloğu olabilir.",
  ozel_useClient: "“{detail}” kullanılamaz: indirilen projede bloklar sunucuda çiziliyor.",
  ozel_importYasak: "“{detail}” import edilemez (aşağıdaki listeye bak).",
  ozel_respBicimi: "resp()'i resp(propAdi, \"önek\") biçiminde yaz.",
  ozel_tipYok: "Prop'lara tip ver, örneğin ({ title }: { title: string }). İndirilen proje strict TypeScript; tipsiz parametreyle derlenmez.",
  ozel_sozdizimi: "{detail}",
  ozel_calismadi: "Kod hata verdi: {detail}",
  ozel_yuklenemedi: "Blok derleyicisi yüklenemedi ({detail}). Yeniden denemek için sayfayı yenile.",
  ozel_alanlarNesneDegil: "`fields` bir nesne olmalı.",
  ozel_alanAdiAyrilmis: "“{detail}” ayrılmış bir alan adı.",
  ozel_alanTuru: "Bilinmeyen alan türü ({detail}).",
  ozel_alanSecenek: "“{detail}” için seçenekler (options) gerekli.",
  ozel_alanAlt: "“{detail}” için arrayFields ya da objectFields gerekli.",
  ozel_varsayilanNesneDegil: "`defaultProps` bir nesne olmalı.",
  ozel_sabitRenk: "Sabit renk {detail}: blok temayı izlesin diye var(--c-…) kullan.",
  ozel_imgAlt: "<img>'de alt metni yok.",
  ozel_imgLazy: "<img>'de loading=\"lazy\" yok.",
  ozel_revealYok: "Animasyon ayarı çalışsın diye içeriği <Reveal anim={animation}> ile sar.",
};

export const UI: Record<Lang, Record<UIKey, string>> = { en: EN, tr: TR };

/** UI dizesi + {sarmal} yerine koyma. */
export function ui(lang: Lang, key: UIKey, vars?: Record<string, string | number>): string {
  const ham = UI[lang][key];
  if (!vars) return ham;
  return ham.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}

/* --------------------------------------------- blok ve alan etiketleri */

/**
 * Türkçe etiket -> İngilizce karşılığı.
 *
 * Anahtar Türkçe çünkü config dosyaları Türkçe yazıldı ve öyle kalıyor;
 * çeviri tek bir tabloda toplanıyor. Eksik anahtar sessizce geçmez.
 */
export const ETIKET: Record<string, string> = {
  // blok adları
  Minimal: "Minimal",
  Ortalanmış: "Centered",
  Bölünmüş: "Split",
  "Tam ekran": "Full bleed",
  "Metin odaklı": "Text only",
  Hizmetler: "Services",
  Özellikler: "Features",
  Galeri: "Gallery",
  Carousel: "Carousel",
  Referanslar: "Testimonials",
  SSS: "FAQ",
  Fiyatlar: "Pricing",
  Ekip: "Team",
  "Logo şeridi": "Logo strip",
  İstatistikler: "Stats",
  Adımlar: "Steps",
  Video: "Video",
  "Karşılaştırma tablosu": "Comparison table",
  "Menü ve fiyat listesi": "Menu and price list",
  "Saatler ve konum": "Hours and location",
  "Duyuru şeridi": "Announcement bar",
  CTA: "CTA",
  İletişim: "Contact",
  "Alt bilgi": "Footer",

  // ortak alanlar
  Başlık: "Title",
  "Alt başlık": "Subtitle",
  Açıklama: "Description",
  Metin: "Text",
  Bağlantı: "Link",
  Bağlantılar: "Links",
  Etiket: "Label",

  // dizi öğelerinin boşken gösterilen adı (getItemSummary yedeği)
  Kişi: "Person",
  Rakam: "Figure",
  Kalem: "Item",
  Hizmet: "Service",
  Adım: "Step",
  Paket: "Plan",
  Şerit: "Row",
  Logo: "Logo",
  Sütun: "Column",
  Satır: "Row",
  Buton: "Button",
  "Bölüm başlığı": "Section title",
  "Bölüm açıklaması": "Section description",
  "Bölüm kimliği": "Section id",
  "İç boşluk": "Padding",
  Animasyon: "Animation",
  "Logo metni": "Logo text",
  "Menü bağlantıları": "Menu links",
  "Yeni bağlantı": "New link",
  "Sütun sayısı": "Columns",
  İkon: "Icon",
  Kartlar: "Cards",
  Şeritler: "Strips",

  // görsel
  Görsel: "Image",
  "Görsel (16/9)": "Image (16/9)",
  "Görsel (4/3)": "Image (4/3)",
  "Görseller (1/1 önerilir)": "Images (1/1 recommended)",
  "Slaytlar (16/9)": "Slides (16/9)",

  // butonlar
  "Birincil buton": "Primary button",
  "İkincil buton": "Secondary button",
  "Buton metni (boşsa buton çıkmaz)": "Button text (empty = no button)",
  "Buton metni (boşsa çıkmaz)": "Button text (empty = hidden)",
  "Bağlantı (boşsa kart tıklanmaz)": "Link (empty = card not clickable)",
  "İletişime geç": "Get in touch",
  "Teklif al": "Get a quote",

  // iletişim
  "E-posta": "Email",
  Telefon: "Phone",
  Adres: "Address",
  "Çalışma saatleri": "Opening hours",
  "Formun gideceği e-posta (boşsa iletişim e-postası; ikisi de boşsa form çıkmaz)":
    "Form recipient email (falls back to the contact email; with neither, no form is shown)",
  "Form gönderim adresi (boşsa e-posta istemcisi açılır)":
    "Form submit URL (empty = opens the visitor's mail app)",
  "Gönder butonu metni": "Submit button text",
  "Form alan etiketleri": "Form field labels",
  "İsim alanı etiketi": "Name field label",
  "Telefon alanı etiketi": "Phone field label",
  "Mesaj alanı etiketi": "Message field label",
  "Harita gömme adresi (boşsa harita çıkmaz)": "Map embed URL (empty = no map)",
  "İletişim bilgileri": "Contact details",
  "İletişim sütunu": "Contact column",
  "Ek satır (çalışma saatleri vb.)": "Extra line (hours etc.)",

  // footer
  Hakkımızda: "About",
  "Hakkında sütunu": "About column",
  "Bağlantılar sütunu": "Links column",
  "Alt şerit": "Bottom bar",

  // referans / sss
  Alıntı: "Quote",
  Alıntılar: "Quotes",
  İsim: "Name",
  "Unvan / firma": "Role / company",
  Soru: "Question",
  Sorular: "Questions",
  Cevap: "Answer",
  "Nasıl çalışıyoruz": "How we work",

  // fiyatlar
  Paketler: "Plans",
  "Paket adı": "Plan name",
  Fiyat: "Price",
  "Dönem (/ay gibi)": "Period (like /month)",
  "Maddeler (her satır bir madde)": "Features (one per line)",
  "Rozet (doluysa öne çıkar)": "Badge (highlights the plan)",

  // ekip
  Kişiler: "People",
  Görev: "Role",
  "Kısa tanıtım": "Short bio",
  "Portre (1/1)": "Portrait (1/1)",

  // logo şeridi
  "Üst etiket": "Label above",
  Logolar: "Logos",
  "Logo (alt metni firma adı)": "Logo (alt text = company name)",
  "Bağlantı (isteğe bağlı)": "Link (optional)",

  // istatistikler
  Rakamlar: "Figures",
  "Rakam (1.200+ gibi)": "Figure (like 1,200+)",

  // hakkımızda
  "Görsel (4/5)": "Image (4/5)",
  "Görselin yeri": "Image position",
  Solda: "Left",
  Sağda: "Right",

  // adımlar
  Düzen: "Layout",
  "Yan yana": "Side by side",
  "Zaman çizelgesi": "Timeline",

  // saatler ve konum
  Gün: "Day",
  "Saat aralığı": "Hours",
  "Yol tarifi butonu": "Directions button",

  // menü
  Kalemler: "Items",
  Ad: "Name",

  // video
  "YouTube ya da Vimeo adresi": "YouTube or Vimeo link",
  "Kapak görseli (16/9)": "Cover image (16/9)",

  // karşılaştırma
  Sütunlar: "Columns",
  "Sütun adı": "Column name",
  Vurgula: "Highlight",
  Evet: "Yes",
  Hayır: "No",
  Satırlar: "Rows",
  Özellik: "Feature",
  "Değerler (her satır bir sütun; ✓ ya da -)": "Values (one line per column; ✓ or -)",

  // duyuru şeridi
  "Bağlantı metni (boşsa çıkmaz)": "Link text (empty = hidden)",
  Renk: "Color",
  Vurgu: "Accent",
  Sakin: "Subtle",

  // carousel
  "Otomatik oynatma": "Autoplay",
  Kapalı: "Off",
  "3 saniye": "3 seconds",
  "5 saniye": "5 seconds",
  "8 saniye": "8 seconds",

  // ikon adları
  Anahtar: "Wrench",
  Ev: "House",
  Kamyon: "Truck",
  Saat: "Clock",
  Kalkan: "Shield",
  Yıldız: "Star",
  Onay: "Check",

  // sayılar olduğu gibi
  "1": "1",
  "2": "2",
  "3": "3",
  "4": "4",
  "3'lü": "3 up",
  "4'lü": "4 up",

  // blog
  "Blog yazıları": "Blog posts",
  "Yazı başlığı": "Post header",
  "Yazı metni": "Post body",
  Liste: "List",
  "Kapak görselleri": "Cover images",
  Göster: "Show",
  Gizle: "Hide",
  "En fazla yazı (0: hepsi)": "Max posts (0: all)",
  "Geri bağlantısı": "Back link",
  "Metin (## başlık, - madde, **kalın**)": "Text (## heading, - item, **bold**)",

  // önce-sonra
  "Önce ve sonra": "Before and after",
  "Önceki görsel": "Before image",
  "Sonraki görsel": "After image",
  "Önceki görselin etiketi": "Before image label",
  "Sonraki görselin etiketi": "After image label",
  "Ayracın ilk yeri (%)": "Handle start position (%)",
  Oran: "Ratio",
  "Geniş (16/9)": "Wide (16/9)",
  "Klasik (4/3)": "Classic (4/3)",
  Kare: "Square",

  // geri sayım
  "Geri sayım": "Countdown",
  "Tarih (YYYY-AA-GG)": "Date (YYYY-MM-DD)",
  "Saat (SS:DD, boşsa gün başı)": "Time (HH:MM, empty for midnight)",
  "Saat dilimi (UTC farkı)": "Time zone (UTC offset)",
  "Süre dolunca görünen metin": "Text shown when time is up",

  // randevu
  Randevu: "Booking",
  Bilgiler: "Details",
  Bilgi: "Detail",
  Değer: "Value",
  "Randevu sayfasının adresi": "Booking page URL",
  Not: "Note",

  // bülten
  "Bülten kaydı": "Newsletter signup",
  "Bülten servisinin form adresi (boşsa form çıkmaz)": "Newsletter service form URL (no form when empty)",
  "E-posta alanının adı (servis ne istiyorsa)": "Email field name (as your service expects)",
  "E-posta kutusunun etiketi": "Email field label",
  "Buton metni": "Button text",

  // WhatsApp
  "WhatsApp düğmesi": "WhatsApp button",
  "Numara (ülke koduyla: +90 532 …)": "Number (with country code: +1 202 …)",
  "Hazır mesaj (ziyaretçi değiştirebilir)": "Prefilled message (visitors can edit it)",
  "Düğme yazısı (boşsa yalnız simge)": "Button text (icon only when empty)",
  Köşe: "Corner",
  "Sağ alt": "Bottom right",
  "Sol alt": "Bottom left",
};

/** Özel alanların (AnchorField, AnimationField, ...) kendi dizeleri. */
const ALAN_EN = {
  anchorPlaceholder: "e.g. services",
  anchorHintSet: "You can link to this section with {slug}.",
  anchorHintEmpty: "Leave empty if nothing links to this section.",
  anchorInvalid: "Only letters and numbers are used; “{raw}” produced an empty id.",
  anchorDuplicate: "Another block already uses this id — links will jump to the first one.",

  padInherit: "Inherit from theme",
  padCustom: "Custom",
  padHint: "Spacing comes from the density setting in the Theme panel.",

  animType: "Type",
  animNone: "None",
  animFade: "Fade",
  animSlideUp: "Slide up",
  animSlideLeft: "Slide in",
  animScale: "Scale",
  animBlur: "Blur",
  animDuration: "Duration (ms)",
  animDelay: "Delay (ms)",
  animTrigger: "Trigger",
  animOnScroll: "When visible",
  animOnLoad: "On page load",
  animOnce: "Play only once",
  animSplit: "Split heading",
  animSplitNone: "Whole",
  animSplitWord: "By word",
  animSplitChar: "By character",
  animStagger: "Delay between items or parts (ms)",

  imgPick: "Choose file",
  imgRemove: "Remove",
  imgUploading: "Uploading…",
  imgNone: "no image",
  imgDropHint: "Drop an image here. It is resized to 1600px and converted to WebP.",
  imgEmbedded: "Uploaded · {size} · written to {path} in the downloaded repo.",
  imgAlt: "Alt text (required)",
  imgAltPlaceholder: "What is in the image?",
  imgAltWarn: "A project cannot be downloaded with empty alt text (rule 7).",
  imgAltFileName: "This looks like a file name. Describe what the image shows.",
  imgUrl: "or address (URL)",
  imgNotImage: "This is not an image: {type}",
  imgDecodeFail: "Could not decode the image — the file may be damaged.",
  imgSvgTooLarge: "This SVG is larger than {size}. Simplify it or use a PNG/JPEG.",
  imgWebpFail: "Could not convert to WebP.",
  imgReadFail: "Could not read the file.",
  imgNoCanvas: "This browser does not support canvas.",
  imgAdd: "+ Add image",
  imgUp: "Move image {n} up",
  imgDown: "Move image {n} down",
  imgDelete: "Delete image {n}",

  linkPlaceholder: "#section, /page, https://…, tel:…",
  linkHint: "{count} section ids on this page are offered as suggestions.",
  linkHintEmpty: "No block on this page has a section id yet.",
  linkUnknownAnchor: "No block on this page has the id “{id}” — this link goes nowhere.",
  linkUnknownPage: "There is no page at “{path}” — this link goes nowhere.",
  linkUnknownPageAnchor: "The page “{page}” has no block with the id “{id}”.",
  linkSharedAnchor:
    "This block is on every page, and “#…” only works on this one. Write “{to}” so it works from the other pages too.",
  linkHintPages: "{count} section ids on this page and {pages} other pages are offered as suggestions.",

  bpMobile: "Mobile",
  bpTablet: "Tablet",
  bpDesktop: "Desktop",
  imgUrlPlaceholder: "/demo/photo.svg or https://…",
} as const;

export type AlanKey = keyof typeof ALAN_EN;

const ALAN_TR: Record<AlanKey, string> = {
  anchorPlaceholder: "örn. hizmetler",
  anchorHintSet: "Bu bölüme {slug} ile bağlantı verebilirsiniz.",
  anchorHintEmpty: "Boş bırakılırsa bölüme çapa bağlantısı verilemez.",
  anchorInvalid: "Yalnızca harf ve rakam kullanılır; “{raw}” boş bir kimlik üretti.",
  anchorDuplicate: "Bu kimliği başka bir blok da kullanıyor — bağlantılar ilkine gider.",

  padInherit: "Temadan devral",
  padCustom: "Özelleştir",
  padHint: "Boşluk, Tema panelindeki yoğunluk ayarından geliyor.",

  animType: "Tür",
  animNone: "Yok",
  animFade: "Belirme",
  animSlideUp: "Aşağıdan kayma",
  animSlideLeft: "Yandan kayma",
  animScale: "Büyüme",
  animBlur: "Bulanıklaşma",
  animDuration: "Süre (ms)",
  animDelay: "Gecikme (ms)",
  animTrigger: "Tetikleyici",
  animOnScroll: "Görünürken",
  animOnLoad: "Sayfa açılırken",
  animOnce: "Sadece bir kez oynat",
  animSplit: "Başlığı böl",
  animSplitNone: "Bütün halinde",
  animSplitWord: "Kelime kelime",
  animSplitChar: "Harf harf",
  animStagger: "Öğe ya da parça arası gecikme (ms)",

  imgPick: "Dosya seç",
  imgRemove: "Kaldır",
  imgUploading: "Yükleniyor…",
  imgNone: "görsel yok",
  imgDropHint: "Buraya sürükleyip bırakabilirsiniz. 1600px'e küçültülüp WebP'ye çevrilir.",
  imgEmbedded: "Yüklendi · {size} · indirilen repoda {path} altına yazılır.",
  imgAlt: "Alt metni (zorunlu)",
  imgAltPlaceholder: "Görselde ne görünüyor?",
  imgAltWarn: "Boş alt metniyle proje indirilemez (kural 7).",
  imgAltFileName: "Bu bir dosya adına benziyor. Görselde ne göründüğünü yazın.",
  imgUrl: "ya da adres (URL)",
  imgNotImage: "Bu bir görsel değil: {type}",
  imgDecodeFail: "Görsel çözülemedi — dosya bozuk olabilir.",
  imgSvgTooLarge: "Bu SVG {size} sınırından büyük. Sadeleştirin ya da PNG/JPEG kullanın.",
  imgWebpFail: "WebP'ye çevrilemedi.",
  imgReadFail: "Dosya okunamadı.",
  imgNoCanvas: "Tarayıcı canvas desteklemiyor.",
  imgAdd: "+ Görsel ekle",
  imgUp: "{n}. görseli yukarı taşı",
  imgDown: "{n}. görseli aşağı taşı",
  imgDelete: "{n}. görseli sil",

  linkPlaceholder: "#bolum, /sayfa, https://…, tel:…",
  linkHint: "Sayfadaki {count} bölüm kimliği öneri olarak sunuluyor.",
  linkHintEmpty: "Bu sayfada henüz bölüm kimliği verilmiş blok yok.",
  linkUnknownAnchor: "Sayfada “{id}” kimlikli blok yok — bu bağlantı hiçbir yere gitmiyor.",
  linkUnknownPage: "“{path}” adresinde bir sayfa yok — bu bağlantı hiçbir yere gitmiyor.",
  linkUnknownPageAnchor: "“{page}” sayfasında “{id}” kimlikli blok yok.",
  linkSharedAnchor:
    "Bu blok her sayfada var ve “#…” yalnızca bu sayfada çalışır. Öteki sayfalardan da gitsin diye “{to}” yazın.",
  linkHintPages: "Bu sayfadaki {count} bölüm kimliği ve {pages} sayfa daha öneri olarak sunuluyor.",
  bpMobile: "Mobil",
  bpTablet: "Tablet",
  bpDesktop: "Masaüstü",
  imgUrlPlaceholder: "/demo/gorsel.svg veya https://…",
};

export const ALAN: Record<Lang, Record<AlanKey, string>> = { en: ALAN_EN, tr: ALAN_TR };

export function alan(lang: Lang, key: AlanKey, vars?: Record<string, string | number>): string {
  const ham = ALAN[lang][key];
  if (!vars) return ham;
  return ham.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}

/** Blok açıklamaları — çekmecedeki tooltip. */
/** Blok açıklamaları — metin lib/block-info.mjs'te (export de okuyor). */
export const BLOK_ACIKLAMA: Record<string, Record<Lang, string>> = BLOK_BILGI;

/** Kategori başlıkları (puck/config.tsx · categories). */
export const KATEGORI: Record<string, Record<Lang, string>> = {
  header: { en: "Header", tr: "Başlık" },
  hero: { en: "Hero", tr: "Hero" },
  icerik: { en: "Content", tr: "İçerik" },
  blog: { en: "Blog", tr: "Blog" },
  iletisim: { en: "Contact", tr: "İletişim" },
  footer: { en: "Footer", tr: "Alt bilgi" },
  ozel: { en: "Your blocks", tr: "Kendi blokların" },
};
