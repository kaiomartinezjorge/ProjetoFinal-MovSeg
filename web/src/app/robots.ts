import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const origem = process.env.MOVSEG_WEB_ORIGIN;
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: origem ? new URL("/sitemap.xml", origem).href : undefined,
  };
}
