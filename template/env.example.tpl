# Yayın adresi. sitemap.ts, robots.ts ve Open Graph adresleri bunu kullanır.
# Sonunda eğik çizgi olmasın.
#
# Editörde girdiğiniz adres zaten kodda varsayılan (app/site-url.ts);
# değiştirmek istemiyorsanız bu dosyaya dokunmanız gerekmez.
#
# Değiştirmek için ya bu dosyayı .env.local olarak kopyalayın (yalnızca bu
# bilgisayarda geçerli, git'e girmez):
#   cp .env.example .env.local
# ya da aynı adı ve değeri barındırma platformunun ortam değişkenlerine
# ekleyin (Vercel: Settings → Environment Variables, Netlify: Site
# configuration → Environment variables).
NEXT_PUBLIC_SITE_URL={{siteUrl}}
