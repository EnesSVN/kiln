/**
 * The first texts of a newly added block on a Turkish site.
 *
 * The blocks' defaults are English (puck/*.config.ts): on a Turkish site
 * they were added with "Your headline here", "What we do". If the site's
 * language is Turkish, the fields in this table are written over the
 * default (puck/config.tsx · translateBlockConfig). Lists are replaced whole,
 * objects field by field.
 *
 * The section ids are Turkish too and match each other: "#hizmetler" in
 * the top menu is the Services block's id, "#iletisim" the Contact one's.
 * When both blocks are added, the link works from the start; before, a
 * newly added hero gave a "link goes nowhere" warning right away.
 *
 * Editor only; does not go into the downloaded project.
 */
export const DEFAULTS_TR: Record<string, Record<string, unknown>> = {
  About: {
    anchorId: "hakkimizda",
    eyebrow: "Hakkımızda",
    title: "Biz kimiz",
    text: "Hikâyenizi birkaç cümleyle anlatın: ne zaman başladınız, en iyi ne yapıyorsunuz, kimlerle çalışıyorsunuz.\n\nİkinci paragraf sizinle çalışmayı neyin farklı kıldığını söyleyebilir.",
    cta: { label: "", href: "#iletisim" },
  },
  Announcement: {
    text: "Ocak boyunca ücretsiz ön görüşme.",
    link: { label: "Randevu alın", href: "#iletisim" },
  },
  BeforeAfter: {
    title: "Önce ve sonra",
    subtitle: "Karşılaştırmak için tutamağı kaydırın.",
    beforeLabel: "Önce",
    afterLabel: "Sonra",
  },
  Booking: {
    anchorId: "randevu",
    title: "Randevu alın",
    subtitle: "Size uyan bir saat seçin. Yeri gösterelim, sorularınızı yanıtlayalım.",
    details: [
      { label: "Süre", value: "45 dakika" },
      { label: "Ücret", value: "Ücretsiz" },
    ],
    button: { label: "Saat seçin", href: "" },
    note: "Onay e-posta ile gelir.",
  },
  Carousel: { title: "Görseller" },
  Comparison: {
    anchorId: "karsilastirma",
    title: "Paketleri karşılaştırın",
    plans: [
      { name: "Başlangıç", featured: false },
      { name: "Pro", featured: true },
      { name: "Kurumsal", featured: false },
    ],
    rows: [
      { label: "Proje", values: "1\nSınırsız\nSınırsız" },
      { label: "E-posta desteği", values: "✓\n✓\n✓" },
      { label: "Kendi alan adı", values: "-\n✓\n✓" },
      { label: "Size özel temsilci", values: "-\n-\n✓" },
    ],
  },
  Contact: {
    anchorId: "iletisim",
    title: "İletişim",
    submitLabel: "Gönder",
    formLabels: { name: "Ad soyad", phone: "Telefon", message: "Mesajınız" },
  },
  Countdown: {
    title: "Kapılar açılıyor",
    endedText: "Açıldık. Sizi bekliyoruz!",
  },
  CTA: {
    title: "Başlamaya hazır mısınız?",
    cta: { label: "Bize ulaşın", href: "#iletisim" },
  },
  FAQ: {
    anchorId: "sss",
    title: "Sık sorulanlar",
    items: [{ question: "Sorunuz buraya", answer: "Yanıt buraya gelir." }],
  },
  Features: {
    anchorId: "ozellikler",
    title: "Neler sunuyoruz",
    items: [
      {
        title: "Özellik başlığı",
        text: "Bu özelliği bir iki cümleyle anlatın.",
        image: { src: "", alt: "" },
      },
    ],
  },
  Footer: {
    about: { title: "Hakkımızda", text: "İşletme hakkında bir iki cümle." },
    links: {
      title: "Bağlantılar",
      items: [
        { label: "Hizmetler", href: "#hizmetler" },
        { label: "İletişim", href: "#iletisim" },
      ],
    },
    contact: { title: "İletişim" },
    bottomText: "© 2026 Şirketinizin adı",
  },
  Gallery: { anchorId: "galeri", title: "Galeri" },
  HeaderCentered: {
    logo: "Şirketinizin adı",
    links: [
      { label: "Hizmetler", href: "#hizmetler" },
      { label: "Hakkımızda", href: "#hakkimizda" },
      { label: "İletişim", href: "#iletisim" },
    ],
  },
  HeaderSplit: {
    logo: "Şirketinizin adı",
    links: [
      { label: "Hizmetler", href: "#hizmetler" },
      { label: "Yorumlar", href: "#yorumlar" },
    ],
    cta: { label: "Teklif alın", href: "#iletisim" },
  },
  HeaderMinimal: {
    logo: "Şirketinizin adı",
    links: [
      { label: "Hizmetler", href: "#hizmetler" },
      { label: "İletişim", href: "#iletisim" },
    ],
  },
  HeroFull: {
    title: "Başlığınız burada",
    subtitle: "Ne yaptığınızı anlatan tek bir cümle.",
    cta: { label: "Bize ulaşın", href: "#iletisim" },
    secondaryCta: { label: "Hizmetler", href: "#hizmetler" },
  },
  HeroText: {
    title: "Başlığınız burada",
    subtitle: "Ne yaptığınızı anlatan tek bir cümle.",
    cta: { label: "Teklif alın", href: "#iletisim" },
    secondaryCta: { label: "Nasıl çalışıyoruz", href: "#hizmetler" },
  },
  HeroSplit: {
    title: "Başlığınız burada",
    subtitle: "Ne yaptığınızı anlatan tek bir cümle.",
    cta: { label: "Bize ulaşın", href: "#iletisim" },
  },
  Location: {
    anchorId: "konum",
    title: "Çalışma saatleri",
    address: "Sokak ve numara\nİlçe, Şehir",
    hours: [
      { day: "Pazartesi–Cuma", time: "09:00–18:00" },
      { day: "Cumartesi", time: "10:00–16:00" },
      { day: "Pazar", time: "Kapalı" },
    ],
  },
  LogoStrip: {
    title: "Bize güvenenler",
    logos: [
      { image: { src: "", alt: "Firma" } },
      { image: { src: "", alt: "Firma" } },
      { image: { src: "", alt: "Firma" } },
      { image: { src: "", alt: "Firma" } },
    ],
  },
  Newsletter: {
    anchorId: "bulten",
    title: "Haberlerimizi alın",
    subtitle: "Ayda bir kısa e-posta. Reklam yok.",
    buttonLabel: "Abone ol",
    note: "İstediğiniz zaman ayrılabilirsiniz.",
  },
  Columns: {
    col1: [
      { type: "Heading", props: { text: "Birinci sütun", level: "h3" } },
      { type: "Paragraph", props: { text: "Sütuna metin, görsel ve buton sürükleyin.", tone: "muted" } },
    ],
    col2: [
      { type: "Heading", props: { text: "İkinci sütun", level: "h3" } },
      { type: "Paragraph", props: { text: "Her sütun bloklarını yukarıdan aşağı dizer.", tone: "muted" } },
    ],
  },
  Heading: { text: "Bir başlık" },
  Paragraph: { text: "Sayfanın bu bölümü hakkında birkaç cümle." },
  Button: { label: "İletişime geçin", href: "#iletisim" },
  PriceList: {
    anchorId: "menu",
    title: "Menü",
    items: [
      { name: "Espresso", price: "60 ₺", description: "" },
      { name: "Flat white", price: "90 ₺", description: "Çift shot, ısıtılmış süt." },
      { name: "Filtre kahve", price: "75 ₺", description: "" },
      { name: "Cheesecake", price: "140 ₺", description: "Her sabah taze." },
    ],
  },
  Pricing: {
    anchorId: "fiyatlar",
    title: "Fiyatlar",
    plans: [
      {
        name: "Başlangıç",
        price: "490 ₺",
        period: "/ay",
        description: "Denemek için.",
        features: "Bir proje\nE-posta desteği",
        cta: { label: "Başlayın", href: "#iletisim" },
      },
      {
        name: "Pro",
        price: "1.290 ₺",
        period: "/ay",
        description: "Büyüyen ekipler için.",
        features: "Sınırsız proje\nÖncelikli destek\nKendi alan adı",
        badge: "En çok seçilen",
        cta: { label: "Başlayın", href: "#iletisim" },
      },
      {
        name: "Kurumsal",
        price: "Konuşalım",
        description: "Daha büyük ihtiyaçlar için.",
        features: "Pro'daki her şey\nSize özel temsilci",
        cta: { label: "Bize ulaşın", href: "#iletisim" },
      },
    ],
  },
  Services: {
    anchorId: "hizmetler",
    title: "Ne yapıyoruz",
    items: [
      { icon: "shield", title: "Hizmet adı", text: "Bu hizmet hakkında bir iki cümle." },
      { icon: "clock", title: "Hizmet adı", text: "Bu hizmet hakkında bir iki cümle." },
      { icon: "key", title: "Hizmet adı", text: "Bu hizmet hakkında bir iki cümle." },
    ],
  },
  Stats: {
    anchorId: "rakamlar",
    items: [
      { value: "12", label: "Yıllık deneyim" },
      { value: "1.200+", label: "Tamamlanan iş" },
      { value: "%98", label: "Memnun müşteri" },
      { value: "24 sa", label: "Ortalama yanıt süresi" },
    ],
  },
  Steps: {
    anchorId: "surec",
    title: "Nasıl çalışıyoruz",
    items: [
      { title: "Bize yazın", text: "Neye ihtiyacınız olduğunu anlatın. Bir gün içinde dönüyoruz." },
      { title: "Planlayalım", text: "Kapsamı, fiyatı ve tarihi yazılı olarak netleştiriyoruz." },
      { title: "Teslim edelim", text: "İşi yapıyor, sonucu birlikte gözden geçiriyoruz." },
    ],
  },
  Team: {
    anchorId: "ekip",
    title: "Ekibimiz",
    members: [
      { name: "Ad Soyad", role: "Görev", bio: "", image: { src: "", alt: "" } },
      { name: "Ad Soyad", role: "Görev", bio: "", image: { src: "", alt: "" } },
      { name: "Ad Soyad", role: "Görev", bio: "", image: { src: "", alt: "" } },
    ],
  },
  Testimonials: {
    anchorId: "yorumlar",
    title: "Müşterilerimiz ne diyor",
    items: [{ quote: "Müşterinizin sizinle çalışma deneyimi hakkında söyledikleri.", author: "Müşteri adı", role: "Görevi ya da şirketi" }],
  },
  Video: { anchorId: "video", title: "Yakından görün" },
  WhatsApp: {
    prefill: "Merhaba! Bir sorum var.",
    label: "Bize yazın",
  },
  BlogList: { anchorId: "yazilar", title: "Yazılar" },
  Article: {
    body: "Yazının ana fikrini bir iki cümleyle verin.\n\n## Bir ara başlık\n\nParagrafların arasında bir satır boşluk bırakın. Önemli bir ifade için **kalın**, kaynak için [bir bağlantı](https://example.com) kullanın.\n\n- Liste öğesi tireyle başlar\n- Bir öğe daha",
  },
};

/** Merges objects field by field; arrays and plain values are replaced whole. */
export function mergeDefaults<T>(base: T, max: Record<string, unknown> | undefined): T {
  if (!max) return base;
  const result: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(max)) {
    const old = result[k];
    result[k] =
      v && typeof v === "object" && !Array.isArray(v) && old && typeof old === "object" && !Array.isArray(old)
        ? mergeDefaults(old, v as Record<string, unknown>)
        : v;
  }
  return result as T;
}
