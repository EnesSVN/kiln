# {{title}}

Bu bir Astro projesidir. Hiçbir site kurucusuna bağlı değildir —
`node_modules` dışında dosyaların hepsi sizindir, elle düzenleyebilirsiniz.
Bloklar React bileşeni; Astro her sayfayı build sırasında düz HTML'e çevirir.

## Çalıştırma

```bash
npm install
npm run dev
```

Yayın derlemesi (statik dosyalar `dist/` altına çıkar, her statik
barındırmaya yüklenebilir):

```bash
npm run build
npm run preview
```

## Yapı

```
src/
  layouts/Layout.astro    <head>: başlık, açıklama, paylaşım etiketleri, JSON-LD
  components/Blocks.astro bir sayfanın bloklarını sırayla çizer
  pages/index.astro       ana sayfa
{{routeTree}}  pages/sitemap.xml.ts    site haritası (noindex'li sayfalar dışarıda)
  pages/robots.txt.ts     arama motorlarına site haritasını gösterir
  pages/manifest.webmanifest.ts
  content.ts              content/site.json'u tipli okur
  styles/globals.css      Tailwind + animasyon CSS'i
  styles/tokens.css       renk/tipografi değişkenleri
blocks/                   sitede kullanılan bloklar
lib/                      resp(), Reveal, ortak parçalar
content/
  site.json               SİTENİN İÇERİĞİ — metinleri buradan düzenleyin
astro.config.mjs          yayın adresi, fontlar, React ve Tailwind
```

## Sayfalar

{{pageList}}{{postNote}}

## Bu sitedeki bloklar

{{blockList}}

Her blok `blocks/` altında kendi başına yeten tek bir dosya; doğrudan
düzenleyebilir ya da silebilirsiniz.

## İçeriği değiştirmek

Metinler, görseller ve boşluklar `content/site.json` içindedir. Her sayfa
`pages` listesinde bir kayıt: `slug` adresi (`""` ana sayfa,
`"hakkimizda"` → `/hakkimizda`), `nodes` sayfanın blokları. Dosyayı
düzenleyip kaydedin, `npm run dev` açıksa sayfa kendini yeniler.

{{addPageNote}}

Dosyayı elle düzenledikten sonra `npm run check` çalıştırın. Dosyayı bu
sitedeki her bloğun biçimini tarif eden `content/site.schema.json` ile
karşılaştırır ve derleme hata vermeden önce her sorunu satırıyla söyler.
JSON Schema tanıyan editörler aynı dosyadan öneri de verebilir.

## Renkleri değiştirmek

`src/styles/tokens.css`. Bloklar sabit renk içermez, hepsi bu değişkenleri
okur.

Telefon tarayıcısının çubuk rengi (`theme-color`) ve "ana ekrana ekle"
renkleri `content/site.json` içindeki `tokens.colors`'tan okunur; site
ikonları (`public/favicon.svg`, `public/apple-touch-icon.svg`) da aynı
renkle çizilmiştir. Ana rengi değiştirirseniz bu üç yeri de değiştirin.

## Boşluk ölçeği

Boşluklar sabit bir ölçekten seçilir: 0, 4, 8, 12, 16, 24, 32, 48, 64, 96.
`site.json` içinde bu ölçeğin dışında bir değer yazarsanız en yakın basamağa
yuvarlanır ve development modunda konsola uyarı düşer.

Yeni bir boşluk değeri kullanacaksanız `src/styles/globals.css` içindeki
`@source inline(...)` satırına da eklemeniz gerekir — yoksa Tailwind o
sınıfı üretmez.

## Yeni bir indirmeyle güncellemek

Yeni indirme her zaman projenin tamamıdır. Bu klasörün üstüne açılırsa
içindeki her dosyanın yerine geçer, elle değiştirdikleriniz de dahil. Git
ile bunun yerine değişiklikleriniz ve yeni indirme birleştirilir.

Bir kez, ilk indirmeden hemen sonra ve kendi değişikliğinizden önce:

```bash
git init
git add -A
git commit -m "First download"
git branch export
```

Projeyi her yeniden indirdiğinizde:

```bash
git worktree add ../site-export export
git -C ../site-export rm -rq .
unzip -oq /path/to/new-download.zip -d ../site-export
git -C ../site-export add -A
git -C ../site-export commit --allow-empty -m "New download"
git worktree remove ../site-export
git merge export
```

`export` dalında yalnızca indirmeler durur; sizin işiniz kendi dalınızda
kalır, birleştirme de iki indirme arasında değişeni getirir. Yeni indirmede
artık olmayan dosya silinir, sizin eklediğiniz dosyalar kalır. Birleştirme
`content/site.json` içinde bir çatışmada durursa çatışmayı çözüp
`npm run check` çalıştırın. Windows'ta `unzip` yerine PowerShell'de
`Expand-Archive path\to\new-download.zip -DestinationPath ..\site-export -Force` ile
açın.

Bunu güvenli tutan kurallar:

- `export` dalına elle commit atmayın, kendi dalınızı ona birleştirmeyin
  (GitHub'daki "Update branch" düğmesi tam bunu yapar).
- `export`'u yalnızca birleştirme commit'iyle alın: squash da rebase de yok.
- `export`'tan gelen bir birleştirmeyi geri almayın (revert); yeni bir
  commit'le düzeltin.
- Yukarıdaki gibi ayrı bir worktree kullanın, bu klasörde
  `git switch export` değil: izlenmeyen dosyalar indirmeye girer ve sonra
  silinir.

İlk commit'ten önce dosya değiştirdiyseniz `export`'u başlatacak temiz bir
indirme yoktur. Ayrı bir worktree'de `git switch --orphan export` ile yeni
indirmeden kurun, sonra `git merge export --allow-unrelated-histories` ile
birleştirip gösterdiği çatışmaları çözün. Git olmadan yeni indirmeyi yeni
bir klasöre açın ve kendi değişikliklerinizi elle taşıyın: kendiliğinden
taşınmazlar.

## Notlar

- Yayın adresi tek yerde, `astro.config.mjs`. Şu an {{siteUrl}}: editörde
  girdiğiniz adres ya da adres girilmediyse yer tutucu. Site haritası,
  `robots.txt`, kanonik adresler ve JSON-LD oradan okur. Değiştirmek için
  barındırma platformunda (Vercel, Netlify) `SITE_URL` ortam değişkenini
  tanımlayın. `.env` yalnızca kendi bilgisayarınızda geçerli: git'e
  girmediği için yayın platformu onu görmez. Adres `example.com` kalırsa
  `npm run build` uyarı verir.
- Her sayfanın arama başlığı, açıklaması ve paylaşım görseli
  `content/site.json`'daki sayfa kaydında: `seoTitle`, `description`,
  `ogImage`. Boş bırakılanın yerine sitenin `meta` alanındaki kullanılır.
  `"noindex": true` yazılan sayfa arama motorlarından gizlenir ve site
  haritasına girmez.
- Next.js sürümünden farklı olarak build sırasında sosyal medya kartı
  çizilmez: paylaşım görseli olmayan sayfa görselsiz paylaşılır. Görsel
  için `ogImage` (ya da sitenin `meta.ogImage`'ı) alanını doldurun.
- Fontlar build sırasında indirilir ve sitenin kendi alanından servis
  edilir (Astro'nun font desteği, `astro.config.mjs` içindeki `fonts`).
- Tarayıcıya JavaScript taşıyan tek blok, sitede varsa kaydırmalı galeri
  (`src/components/Blocks.astro` içinde `client:visible`). Mobil menü
  JavaScript'siz çalışır.
- Site ikonu `public/favicon.svg` ve `public/apple-touch-icon.svg`. iOS
  SVG dokunma ikonunu yok sayabilir; PNG isterseniz `apple-touch-icon.png`
  koyup `src/layouts/Layout.astro` ve manifest'teki adı değiştirin.
- Bulunamayan adreste `src/pages/404.astro` gösterilir (`dist/404.html`):
  sitenin menüsü ve alt bilgisiyle.
