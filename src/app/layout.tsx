import type { Metadata, Viewport } from "next";
import { Inter, Pixelify_Sans } from "next/font/google";
import "./globals.css";

// Downloaded while building and served from our own site.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const pixelify = Pixelify_Sans({ subsets: ["latin"], variable: "--font-pixelify" });

const site = process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
const description = "Build algorithms from blocks, watch them run in a blocky pixel world, and revise them just before you would forget.";

export const metadata: Metadata = {
  metadataBase: new URL(site || "http://localhost:3000"),
  title: { default: "AlgoBlocks: DSA you can see, play and remember", template: "%s · AlgoBlocks" },
  description,
  openGraph: { title: "AlgoBlocks", description, images: "/thumbnail.png", type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#111c20",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${pixelify.variable}`}>
      <body>{children}</body>
    </html>
  );
}
