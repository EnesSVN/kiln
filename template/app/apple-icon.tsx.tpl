import { ImageResponse } from "next/og";

/**
 * Telefonda "ana ekrana ekle" ikonu, build sırasında PNG olarak çiziliyor.
 * Next dokunma ikonunu yalnızca PNG ya da JPG olarak tanıyor; SVG dosyası
 * rota olmuyor ve manifest'teki ikon 404 veriyordu. iOS da SVG dokunma
 * ikonunu kullanmıyor. Köşeleri telefon kendisi yuvarlıyor.
 */
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: {{primaryColorJs}},
          color: {{primaryFgColorJs}},
          fontSize: 104,
          fontWeight: 600,
        }}
      >
        {{{iconLetterJs}}}
      </div>
    ),
    size,
  );
}
