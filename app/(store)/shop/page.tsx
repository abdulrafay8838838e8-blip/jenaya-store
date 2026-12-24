import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ProductCard } from "@/components/store/product-card";
import { ShopFilters } from "@/components/store/shop-filters";
import { PAGE_SIZE, type ShopQuery, getCategories, getProducts, getSettings } from "@/lib/data";
import { toPaisa } from "@/lib/format";

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.slice(0, 80) || undefined;

function parse(p: Params): ShopQuery {
  const sort = one(p.sort);
  const page = Number(one(p.page));
  return {
    q: one(p.q)?.trim(),
    category: one(p.category),
    min: toPaisa(one(p.min) ?? "") || undefined,
    max: toPaisa(one(p.max) ?? "") || undefined,
    available: one(p.available) === "1",
    featured: one(p.featured) === "1",
    sort: sort === "price-low" || sort === "price-high" ? sort : "newest",
    page: Number.isInteger(page) && page > 0 && page < 1000 ? page : 1,
  };
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<Params> }): Promise<Metadata> {
  const q = parse(await searchParams);
  const category = q.category && (await getCategories()).find((c) => c.slug === q.category);
  return {
    title: category ? category.name : "Shop",
    description: category ? category.description : "Every handmade crochet piece in the Jenaya shop.",
    alternates: { canonical: category ? `/shop?category=${category.slug}` : "/shop" },
    robots: q.q ? { index: false } : undefined,
  };
}

export default async function Shop({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const query = parse(params);
  const [{ products, total }, categories, settings] = await Promise.all([getProducts(query), getCategories(), getSettings()]);
  const category = categories.find((c) => c.slug === query.category);
  const pages = Math.ceil(total / PAGE_SIZE);
  const filtered = !!(query.q || query.category || query.min || query.max || query.available || query.featured);
  const at = (page: number) => {
    const u = new URLSearchParams(Object.entries(params).flatMap(([k, v]) => (one(v) ? [[k, one(v)!]] : [])));
    if (page > 1) u.set("page", String(page));
    else u.delete("page");
    return `/shop${u.size ? `?${u}` : ""}`;
  };

  return (
    <div className="wrap pt-8 lg:pt-12">
      <h1>{query.q ? `Results for "${query.q}"` : (category?.name ?? "The shop")}</h1>
      <p className="mt-3 text-lg text-moss">{category?.description || "Everything here was crocheted by hand."}</p>
      <ShopFilters categories={categories.map(({ name, slug }) => ({ name, slug }))} total={total} symbol={settings.currency_symbol} />
      {products.length === 0 ? (
        <div className="mx-auto max-w-md py-16 text-center">
          <Image src="/assets/yarn.svg" alt="" width={170} height={160} unoptimized className="mx-auto" />
          <h2 className="mt-6">{filtered ? "Nothing matches that yet" : "The first pieces are on their way"}</h2>
          <p className="mt-3 mb-7 text-moss">
            {category?.slug === "custom-creations"
              ? "Custom pieces are made to your idea, so there is nothing to browse here. Tell us what you have in mind."
              : filtered
                ? "Try fewer filters or a different word. If you have something particular in mind, we may be able to make it."
                : "Follow along on Instagram to see what is being made."}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/contact?about=a+custom+piece" className="btn btn-main">
              Ask for a custom piece
            </Link>
            {filtered && (
              <Link href="/shop" className="btn btn-soft">
                Clear filters
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
          {products.map((p, i) => (
            <ProductCard key={p.id} product={p} settings={settings} eager={i < 4} />
          ))}
        </div>
      )}
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-16 flex items-center justify-center gap-4">
          {query.page! > 1 && <Link href={at(query.page! - 1)} className="btn btn-soft">Previous</Link>}
          <span>
            Page {query.page} of {pages}
          </span>
          {query.page! < pages && <Link href={at(query.page! + 1)} className="btn btn-soft">Next</Link>}
        </nav>
      )}
    </div>
  );
}
