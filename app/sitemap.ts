import type { MetadataRoute } from "next";
import { sitePages } from "@/lib/navigation/site-map";
import { canonicalOrigin } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  return sitePages.flatMap(({ items }) => items).filter(({ hidden }) => !hidden).map(({ href }) => ({ url: new URL(href, canonicalOrigin).href }));
}
