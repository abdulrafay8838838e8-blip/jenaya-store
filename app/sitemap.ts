import type { MetadataRoute } from "next";
import { getCategories } from "@/lib/data";
import { siteUrl } from "@/lib/env";
import { publicClient } from "@/lib/supabase/public";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const db = publicClient();
  const [categories, { data: products }, { data: pages }] = await Promise.all([
    getCategories(),
    db.from("products").select("slug, updated_at").eq("is_published", true),
    db.from("content_pages").select("slug, updated_at").eq("is_approved", true),
  ]);
  return [
    ...["", "/shop", "/contact"].map((p) => ({ url: siteUrl + p })),
    ...categories.map((c) => ({ url: `${siteUrl}/shop?category=${c.slug}` })),
    ...(products ?? []).map((p) => ({ url: `${siteUrl}/product/${p.slug}`, lastModified: p.updated_at })),
    ...(pages ?? []).map((p) => ({ url: `${siteUrl}/${p.slug}`, lastModified: p.updated_at })),
  ];
}
