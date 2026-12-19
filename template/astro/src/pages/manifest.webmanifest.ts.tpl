import type { APIRoute } from "astro";
import { data } from "../content";

/** The name, colors and icons used for "add to home screen" on a phone. */
export const GET: APIRoute = () => {
  const colors = data.tokens?.colors;
  const manifest = {
    name: data.meta.title,
    short_name: data.meta.title.split(/\s*(?:\||[—–]|\s-\s)\s*/)[0].trim().slice(0, 24) || data.meta.title,
    description: data.meta.description ?? "",
    start_url: "/",
    display: "standalone",
    background_color: colors?.bg ?? "#ffffff",
    theme_color: colors?.primary ?? "#111111",
    icons: [
      { src: "/favicon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-touch-icon.svg", sizes: "180x180", type: "image/svg+xml" },
    ],
  };
  return new Response(`${JSON.stringify(manifest, null, 2)}\n`, {
    headers: { "Content-Type": "application/manifest+json" },
  });
};
