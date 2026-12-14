import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const origem = process.env.MOVSEG_WEB_ORIGIN;
  if (!origem) return [];
  return ["/", "/privacidade"].map((path) => ({ url: new URL(path, origem).href }));
}
