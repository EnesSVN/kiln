import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: {{titleJs}},
    short_name: {{shortTitleJs}},
    description: {{descriptionJs}},
    start_url: "/",
    display: "standalone",
    background_color: {{bgColorJs}},
    theme_color: {{primaryColorJs}},
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon.svg", sizes: "180x180", type: "image/svg+xml" },
    ],
  };
}
