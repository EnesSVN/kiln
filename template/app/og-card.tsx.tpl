import { ImageResponse } from "next/og";

/**
 * Sosyal medya kartı — build sırasında, sitenin renkleriyle çizilir.
 *
 * Ana sayfanın kartı (opengraph-image.tsx) ve öteki sayfalarınki
 * ([slug]/opengraph-image.tsx) aynı tasarımı kullanıyor; değiştirmek için
 * burayı düzenlemek yeterli. `next/og` Next paketinin içinde geliyor —
 * yeni bağımlılık yok, özel font da gerekmiyor.
 *
 * Kart sitenin fontunu değil `next/og`'un kendi yazı tipini kullanıyor:
 * sitenin fontunu karta koymak build sırasında font dosyası indirmek
 * demek. O yazı tipinin tek ağırlığı var, bu yüzden kalınlık verilmiyor.
 */
export function ogCard(title: string, subtitle: string, size: { width: number; height: number }) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: {{bgColorJs}},
          color: {{fgColorJs}},
          padding: 80,
          fontSize: 64,
          letterSpacing: -1.5,
        }}
      >
        <div style={{ display: "flex", maxWidth: 1000, lineHeight: 1.15 }}>{title}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 24, fontSize: 28 }}>
          <div style={{ width: 96, height: 12, background: {{primaryColorJs}}, borderRadius: 6 }} />
          <div style={{ display: "flex", color: {{mutedColorJs}} }}>{subtitle}</div>
        </div>
      </div>
    ),
    size,
  );
}
