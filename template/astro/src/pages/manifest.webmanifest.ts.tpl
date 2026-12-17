import type { APIRoute } from "astro";
import { data } from "../content";

/** Telefonda "ana ekrana ekle" denince kullanılan ad, renk ve ikonlar. */
export const GET: APIRoute = () => {
  const renkler = data.tokens?.colors;
  const manifest = {
    name: data.meta.title,
    short_name: data.meta.title.split(/\s*(?:\||[—–]|\s-\s)\s*/)[0].trim().slice(0, 24) || data.meta.title,
    description: data.meta.description ?? "",
    start_url: "/",
    display: "standalone",
    background_color: renkler?.bg ?? "#ffffff",
    theme_color: renkler?.primary ?? "#111111",
    icons: [
      { src: "/favicon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-touch-icon.svg", sizes: "180x180", type: "image/svg+xml" },
    ],
  };
  return new Response(`${JSON.stringify(manifest, null, 2)}\n`, {
    headers: { "Content-Type": "application/manifest+json" },
  });
};
