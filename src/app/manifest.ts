import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AlgoBlocks",
    short_name: "AlgoBlocks",
    description: "Learn algorithms by playing them.",
    start_url: "/",
    display: "standalone",
    background_color: "#111c20",
    theme_color: "#111c20",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
