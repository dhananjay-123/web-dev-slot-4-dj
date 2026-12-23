import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AlgoBlocks",
    short_name: "AlgoBlocks",
    description: "DSA you can see, play and remember.",
    start_url: "/",
    display: "standalone",
    background_color: "#111c20",
    theme_color: "#111c20",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }, { src: "/icon-192.png", sizes: "192x192", type: "image/png" }],
  };
}
