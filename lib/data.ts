import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { publicClient } from "@/lib/supabase/public";
import type { Category, ContentPage, InstagramPost, PaymentMethod, Product, Section, SectionKey, Settings } from "@/lib/types";

/** Every storefront read carries this tag. Admin saves and new orders expire it straight away. */
export const STORE_TAG = "store";
const opts = { tags: [STORE_TAG], revalidate: 300 };

type Reply<T> = PromiseLike<{ data: T | null; error: { message: string } | null }>;
async function read<T>(q: Reply<T>): Promise<T> {
  const { data, error } = await q;
  if (error) throw new Error(`Could not load store data: ${error.message}`);
  return data as T;
}

export const getSettings = cache(
  unstable_cache(async () => read<Settings>(publicClient().from("store_settings").select("*").single()), ["settings"], opts),
);

export const getSections = cache(
  unstable_cache(
    async () => {
      const rows = await read<Section[]>(publicClient().from("homepage_sections").select("*").order("sort_order"));
      return rows;
    },
    ["sections"],
    opts,
  ),
);
export async function getSection(key: SectionKey) {
  return (await getSections()).find((s) => s.key === key);
}

export const getCategories = cache(
  unstable_cache(
    async () => read<Category[]>(publicClient().from("categories").select("*").eq("is_visible", true).order("sort_order").order("name")),
    ["categories"],
    opts,
  ),
);

export const getPaymentMethods = unstable_cache(
  async () => read<PaymentMethod[]>(publicClient().from("payment_methods").select("*").eq("is_enabled", true).order("sort_order")),
  ["payment-methods"],
  opts,
);

export const getInstagram = unstable_cache(
  async () => read<InstagramPost[]>(publicClient().from("instagram_posts").select("*").order("sort_order").limit(12)),
  ["instagram"],
  opts,
);

export const getPage = cache(
  unstable_cache(
    async (slug: string) => read<ContentPage | null>(publicClient().from("content_pages").select("*").eq("slug", slug).maybeSingle()),
    ["page"],
    opts,
  ),
);

export const PRODUCT_SELECT = "*, product_images(*), product_variants(*), categories(name, slug)";

function tidy(p: Product): Product {
  return {
    ...p,
    product_images: [...p.product_images].sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order),
    product_variants: p.product_variants.filter((v) => v.is_active).sort((a, b) => a.sort_order - b.sort_order),
  };
}

export type ShopQuery = {
  q?: string;
  category?: string;
  min?: number;
  max?: number;
  available?: boolean;
  featured?: boolean;
  sort?: "newest" | "price-low" | "price-high";
  page?: number;
};
export const PAGE_SIZE = 12;

export const getProducts = unstable_cache(
  async (query: ShopQuery) => {
    const select = query.category ? PRODUCT_SELECT.replace("categories(", "categories!inner(") : PRODUCT_SELECT;
    let q = publicClient().from("products").select(select, { count: "exact" }).eq("is_published", true);
    // search_text is lower-case; % and _ are wildcards, so they are escaped
    for (const word of (query.q ?? "").toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6))
      q = q.ilike("search_text", `%${word.replace(/[%_\\]/g, "\\$&")}%`);
    if (query.category) q = q.eq("categories.slug", query.category);
    if (query.min) q = q.gte("effective_price_paisa", query.min);
    if (query.max) q = q.lte("effective_price_paisa", query.max);
    if (query.available) q = q.eq("is_available", true);
    if (query.featured) q = q.eq("is_featured", true);
    if (query.sort === "price-low") q = q.order("effective_price_paisa", { ascending: true, nullsFirst: false });
    if (query.sort === "price-high") q = q.order("effective_price_paisa", { ascending: false, nullsFirst: false });
    const from = ((query.page ?? 1) - 1) * PAGE_SIZE;
    const { data, error, count } = await q
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + PAGE_SIZE - 1);
    if (error) {
      if (error.code === "PGRST103") return { products: [], total: 0 }; // a page past the end
      throw new Error(`Could not load products: ${error.message}`);
    }
    return { products: (data as unknown as Product[]).map(tidy), total: count ?? 0 };
  },
  ["products"],
  opts,
);

export const getFeatured = unstable_cache(
  async () => {
    const rows = await read<Product[]>(
      publicClient().from("products").select(PRODUCT_SELECT).eq("is_published", true).eq("is_featured", true).order("created_at", { ascending: false }).limit(8),
    );
    return rows.map(tidy);
  },
  ["featured"],
  opts,
);

export const getProduct = cache(
  unstable_cache(
    async (slug: string) => {
      const row = await read<Product | null>(
        publicClient().from("products").select(PRODUCT_SELECT).eq("is_published", true).eq("slug", slug).maybeSingle(),
      );
      return row && tidy(row);
    },
    ["product"],
    opts,
  ),
);

export const getRelated = unstable_cache(
  async (id: string, categoryId: string | null) => {
    const base = () => publicClient().from("products").select(PRODUCT_SELECT).eq("is_published", true).neq("id", id).order("created_at", { ascending: false }).limit(4);
    const same = categoryId ? await read<Product[]>(base().eq("category_id", categoryId)) : [];
    if (same.length >= 4) return same.map(tidy);
    const more = await read<Product[]>(base().limit(8));
    return [...same, ...more.filter((m) => !same.some((s) => s.id === m.id))].slice(0, 4).map(tidy);
  },
  ["related"],
  opts,
);

export const getLiveSlugs = unstable_cache(
  async () => (await read<{ slug: string }[]>(publicClient().from("products").select("slug").eq("is_published", true).limit(1000))).map((p) => p.slug),
  ["live-slugs"],
  opts,
);
