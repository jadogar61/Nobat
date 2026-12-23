import type { MetadataRoute } from "next";
import { getPublicConfig } from "@/lib/config";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { name } = await getPublicConfig();
  return {
    name,
    short_name: name.slice(0, 12),
    description: "نوبت‌دهی آنلاین برای همه‌ی مشاغل",
    lang: "fa",
    dir: "rtl",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f3f6f6",
    theme_color: "#0b7f7a",
    categories: ["lifestyle", "business"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "نوبت‌های من", url: "/my", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] }],
  };
}
