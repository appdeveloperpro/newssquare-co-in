import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "News Square | हिंदी समाचार",
    short_name: "News Square",
    description:
      "एटा, उत्तर प्रदेश और देश-दुनिया की ताज़ा खबरें पढ़ें।",
    lang: "hi",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f5f1e9",
    theme_color: "#a6262d",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
