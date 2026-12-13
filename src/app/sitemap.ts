import type { MetadataRoute } from "next";
import { SITE_URL } from "@/i18n/config";

// English-only sitemap. Project pages are noindex and excluded.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${SITE_URL}/`, changeFrequency: "monthly", priority: 1 }];
}
