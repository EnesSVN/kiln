/**
 * Block descriptions — text SHARED by the studio and the export.
 *
 * .mjs because both lib/export-core.mjs (Node) and lib/i18n.ts
 * (TypeScript) read it; the same pattern as tokens-core.mjs and
 * font-catalog.mjs. The block list in the downloaded repo's README is
 * produced from here.
 */
export const BLOCK_DESCRIPTIONS = {
  HeaderMinimal: {
    en: "Logo on the left, links on the right. The plainest header.",
    tr: "Solda logo, sağda bağlantılar. En sade başlık.",
  },
  HeaderCentered: {
    en: "Logo centered, links centered underneath.",
    tr: "Logo ortada, bağlantılar altında ortalanmış.",
  },
  HeaderSplit: {
    en: "Logo on the left, links and one action button on the right.",
    tr: "Solda logo, sağda bağlantılar ve bir eylem düğmesi.",
  },
  LanguageSwitch: {
    en: "A thin strip linking each page to its version in the other language. Only on two-language sites.",
    tr: "Her sayfayı öteki dildeki hâline bağlayan ince şerit. Yalnızca iki dilli sitede.",
  },
  HeroSplit: {
    en: "Heading and text on the left, image on the right.",
    tr: "Solda başlık ve metin, sağda görsel.",
  },
  HeroFull: {
    en: "Full-width image behind, heading on top.",
    tr: "Arkada tam genişlik görsel, üstünde başlık.",
  },
  HeroText: {
    en: "Text only: large heading, description and buttons, centered.",
    tr: "Sadece metin: büyük başlık, açıklama ve düğmeler ortada.",
  },
  Services: {
    en: "Cards with icons. Lists services in 2–4 columns.",
    tr: "İkonlu kartlar. Hizmetleri 2-4 sütunda sıralar.",
  },
  Features: {
    en: "Zig-zag strips where image and text swap sides.",
    tr: "Görsel ve metnin sırayla yer değiştirdiği zig-zag şeritler.",
  },
  Gallery: {
    en: "Even grid of square images. 2, 3 or 4 columns.",
    tr: "Kare görsellerden eşit grid. 2, 3 veya 4 sütun.",
  },
  Carousel: {
    en: "16/9 slides with arrows and dots.",
    tr: "Ok ve noktalarla gezilen 16/9 slaytlar.",
  },
  Stats: {
    en: "Large figures with a short label, like years or projects. 2–4 columns.",
    tr: "Kısa etiketli büyük rakamlar; yıl, proje sayısı gibi. 2-4 sütun.",
  },
  LogoStrip: {
    en: "A thin band of client or partner logos.",
    tr: "Müşteri ya da iş ortağı logolarından ince bir şerit.",
  },
  Team: {
    en: "Square portraits with name, role and a short bio.",
    tr: "Kare portre, isim, görev ve kısa tanıtım.",
  },
  Pricing: {
    en: "Plan cards with price and feature list. A badge highlights one.",
    tr: "Fiyat ve madde listesiyle paket kartları. Rozet birini öne çıkarır.",
  },
  Testimonials: {
    en: "Customer quotes on cards, with name and role.",
    tr: "Müşteri alıntıları, isim ve ünvanıyla kartlarda.",
  },
  FAQ: {
    en: "Question and answer list that opens on click. Uses no JavaScript.",
    tr: "Tıklayınca açılan soru-cevap listesi. JavaScript kullanmaz.",
  },
  CTA: {
    en: "One line of copy with a button beside it.",
    tr: "Tek satır çağrı ve yanında düğme.",
  },
  Contact: {
    en: "Form that posts to email on the left, details and map on the right.",
    tr: "Solda e-postaya giden form, sağda iletişim bilgileri ve harita.",
  },
  Footer: {
    en: "Three columns: about, links, contact.",
    tr: "Üç sütun: tanıtım, bağlantılar, iletişim.",
  },
  Announcement: {
    en: "A thin bar at the very top for an offer or news, with an optional link.",
    tr: "En üstte kampanya ya da haber için ince bir şerit, isteğe bağlı bağlantıyla.",
  },
  About: {
    en: "Your story next to a tall image, with an optional button.",
    tr: "Yanında dikey görselle işletmenin hikâyesi, isteğe bağlı düğmeyle.",
  },
  Steps: {
    en: "Numbered steps side by side, or as a vertical timeline.",
    tr: "Yan yana numaralı adımlar ya da dikey zaman çizelgesi.",
  },
  Video: {
    en: "YouTube or Vimeo video that loads only when played. Uses no JavaScript.",
    tr: "Yalnızca oynatılınca yüklenen YouTube ya da Vimeo videosu. JavaScript kullanmaz.",
  },
  Comparison: {
    en: "Table that compares plans row by row, with checks and dashes.",
    tr: "Paketleri satır satır, onay işareti ve çizgiyle kıyaslayan tablo.",
  },
  Columns: {
    en: "Two to four columns; drag headings, text, images and buttons into each one.",
    tr: "İki ile dört sütun; her birine başlık, metin, görsel ve buton sürüklenir.",
  },
  Heading: {
    en: "A single heading, for inside a column.",
    tr: "Tek bir başlık; sütunun içine konur.",
  },
  Paragraph: {
    en: "A paragraph of text, for inside a column.",
    tr: "Bir paragraf metin; sütunun içine konur.",
  },
  Picture: {
    en: "One image with an optional caption, for inside a column.",
    tr: "Bir görsel ve isteğe bağlı alt yazı; sütunun içine konur.",
  },
  Button: {
    en: "One button link, for inside a column.",
    tr: "Bir buton bağlantısı; sütunun içine konur.",
  },
  PriceList: {
    en: "Menu or price list: name, price and a short note, in 1 or 2 columns.",
    tr: "Menü ya da fiyat listesi: ad, fiyat ve kısa not, 1 ya da 2 sütun.",
  },
  Location: {
    en: "Address, opening hours and a map, without a form.",
    tr: "Adres, çalışma saatleri ve harita; form yok.",
  },
  BlogList: {
    en: "Your blog posts as cards or a list, newest first. Posts are pages marked as posts.",
    tr: "Blog yazıları kartlar ya da liste halinde, en yeni üstte. Yazı olarak işaretlenen sayfalar.",
  },
  CollectionList: {
    en: "The entries of one of your collections (projects, products, people) as cards or a list.",
    tr: "Koleksiyonlarınızdan birinin girişleri (projeler, ürünler, kişiler) kartlar ya da liste halinde.",
  },
  PostHeader: {
    en: "Top of a post: date, title, summary and cover image, taken from the page.",
    tr: "Yazının üstü: tarih, başlık, özet ve kapak görseli; sayfanın bilgisinden.",
  },
  Article: {
    en: "Long text in one readable column, with headings, lists and quotes.",
    tr: "Okunaklı tek sütunda uzun metin; başlık, liste ve alıntıyla.",
  },
  BeforeAfter: {
    en: "Two photos on top of each other with a handle to drag between before and after.",
    tr: "Üst üste iki fotoğraf; aradaki ayraç sürüklenerek önce ve sonra karşılaştırılır.",
  },
  Countdown: {
    en: "Days, hours, minutes and seconds left until an event or the end of an offer.",
    tr: "Bir etkinliğe ya da kampanyanın bitişine kalan gün, saat, dakika ve saniye.",
  },
  Booking: {
    en: "A short summary of an appointment with a button to your booking page.",
    tr: "Randevunun kısa bilgileri ve randevu sayfasına giden düğme.",
  },
  Newsletter: {
    en: "One email field and a button that sends the address to your newsletter service.",
    tr: "Tek e-posta kutusu ve adresi bülten servisine gönderen düğme.",
  },
  WhatsApp: {
    en: "A round button fixed to a bottom corner that opens a WhatsApp chat with you.",
    tr: "Alt köşede sabit duran, sizinle WhatsApp sohbeti açan yuvarlak düğme.",
  },
};
