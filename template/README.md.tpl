# {{title}}

Bu bir Next.js projesidir. Hiçbir site kurucusuna bağlı değildir —
`node_modules` dışında dosyaların hepsi sizindir, elle düzenleyebilirsiniz.

## Çalıştırma

```bash
npm install
npm run dev
```

Yayın derlemesi:

```bash
npm run build
npm start
```

## Yapı

```
app/
  layout.tsx     JSON-LD, <html lang>, global stiller
  page.tsx       ana sayfa: metadata + render
{{routeTree}}  content.ts     content/site.json'u tipli okur
  globals.css    Tailwind + animasyon CSS'i
  tokens.css     renk/tipografi değişkenleri
  site-url.ts    yayın adresi (NEXT_PUBLIC_SITE_URL ile değişir)
  sitemap.ts     adresi site-url.ts'ten okur
  robots.ts      adresi site-url.ts'ten okur
blocks/          sitede kullanılan bloklar
lib/             resp(), Reveal, render
content/
  site.json      SİTENİN İÇERİĞİ — metinleri buradan düzenleyin
```

## Sayfalar

{{pageList}}{{postNote}}

## Bu sitedeki bloklar

{{blockList}}

Her blok `blocks/` altında tek bir dosya; Kiln'e ait hiçbir şey içermez,
doğrudan düzenleyebilir ya da silebilirsiniz.

## İçeriği değiştirmek

Metinler, görseller ve boşluklar `content/site.json` içindedir. Her sayfa
`pages` listesinde bir kayıt: `slug` adresi (`""` ana sayfa,
`"hakkimizda"` → `/hakkimizda`), `nodes` sayfanın blokları. Dosyayı
düzenleyip kaydedin, `npm run dev` açıksa sayfa kendini yeniler.

Yeni sayfa eklemek için listeye bir kayıt daha yazın ve üst menüdeki
`links` listesine `/adres` bağlantısını ekleyin. Menü ve alt bilgi her
sayfada ayrı bir kayıt olarak durur; değiştirdiğinizde hepsini güncelleyin.

## Renkleri değiştirmek

`app/tokens.css`. Bloklar sabit renk içermez, hepsi bu değişkenleri okur.

## Boşluk ölçeği

Boşluklar sabit bir ölçekten seçilir: 0, 4, 8, 12, 16, 24, 32, 48, 64, 96.
`site.json` içinde bu ölçeğin dışında bir değer yazarsanız en yakın basamağa
yuvarlanır ve development modunda konsola uyarı düşer.

Yeni bir boşluk değeri kullanacaksanız `app/globals.css` içindeki
`@source inline(...)` satırına da eklemeniz gerekir — yoksa Tailwind o
sınıfı üretmez.

## Notlar

- Yayın adresi tek yerde, `app/site-url.ts`. Şu an {{siteUrl}}: editörde
  girdiğiniz adres ya da adres girilmediyse yer tutucu. `sitemap.ts`,
  `robots.ts` ve sosyal medya adresleri oradan okur. Değiştirmek için
  barındırma platformunda (Vercel, Netlify) `NEXT_PUBLIC_SITE_URL` ortam
  değişkenini tanımlayın. `.env.local` yalnızca kendi bilgisayarınızda
  geçerli: git'e girmediği için yayın platformu onu görmez. Adres
  `example.com` kalırsa `npm run build` uyarı verir.
- Her sayfanın arama başlığı, açıklaması ve paylaşım görseli
  `content/site.json`'daki sayfa kaydında: `seoTitle`, `description`,
  `ogImage`. Boş bırakılanın yerine sitenin `meta` alanındaki kullanılır.
  `"noindex": true` yazılan sayfa arama motorlarından gizlenir ve site
  haritasına girmez.
- Paylaşım görseli olmayan sayfaların sosyal medya kartı build sırasında
  çizilir (`app/opengraph-image.tsx`, tasarımı `app/og-card.tsx`). Kendi
  görselinizi kullanmak için `ogImage` alanını doldurmanız yeterli.
- Site ikonu `app/icon.svg` ve `app/apple-icon.svg`. Eski Safari sürümleri
  SVG dokunma ikonunu yok sayar; PNG isterseniz aynı adla değiştirin.
