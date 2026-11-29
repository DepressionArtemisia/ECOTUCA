import type { MetadataRoute } from "next";
import { publicSitemapItems } from "@/lib/navigation/site-map";
import { canonicalOrigin } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  return publicSitemapItems.filter((item) => item.status === "ready").map((item) => ({
    url: new URL(item.href, canonicalOrigin).href
  }));
}
