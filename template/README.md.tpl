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

`app/tokens.css`. Bloklar sabit renk içermez, hepsi bu değişkenleri okur.

Telefon tarayıcısının çubuk rengi `{{layoutFile}}`'teki `themeColor`'da,
"ana ekrana ekle" renkleri `app/manifest.ts`'te, ikon renkleri
`app/icon.svg` ve `app/apple-icon.tsx`'te yazılı. Ana rengi
değiştirirseniz bunları da değiştirin.

## Boşluk ölçeği

Boşluklar sabit bir ölçekten seçilir: 0, 4, 8, 12, 16, 24, 32, 48, 64, 96.
`site.json` içinde bu ölçeğin dışında bir değer yazarsanız en yakın basamağa
yuvarlanır ve development modunda konsola uyarı düşer.

Yeni bir boşluk değeri kullanacaksanız `app/globals.css` içindeki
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
- Site ikonu `app/icon.svg`; telefonda ana ekrana eklenince görünen ikon
  `app/apple-icon.tsx` ile build sırasında PNG olarak çizilir. Kendi
  ikonunuzu kullanmak için onu silip yerine `app/apple-icon.png` koyun.
- Bulunamayan adreste `app/not-found.tsx` gösterilir: sitenin menüsü ve
  alt bilgisiyle.
