import type { Metadata } from "next";
import Link from "next/link";
import { ListFilters } from "@/components/admin/list-filters";
import { type ProductRow, ProductTable } from "@/components/admin/product-table";
import { Empty, PageHead, Pager, Panel } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Products" };
const SIZE = 25;

export default async function Products({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { db } = await requireAdmin();
  const p = await searchParams;
  const page = Math.max(1, Number.parseInt(p.page ?? "1") || 1);
  let q = db.from("products").select("id, name, slug, price_paisa, sale_price_paisa, stock, sku, is_published, is_featured, is_sold_out, categories(name), product_images(storage_path, is_primary, is_cutout, sort_order), product_variants(id)", { count: "exact" });
  for (const w of (p.q ?? "").toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5)) q = q.ilike("search_text", `%${w.replace(/[%_\\]/g, "\\$&")}%`);
  if (p.category) q = q.eq("category_id", p.category);
  if (p.show === "published") q = q.eq("is_published", true);
  if (p.show === "hidden") q = q.eq("is_published", false);
  if (p.show === "featured") q = q.eq("is_featured", true);
  if (p.show === "out") q = q.or("stock.eq.0,is_sold_out.eq.true");
  if (p.show === "unpriced") q = q.eq("price_paisa", 0);
  const [{ data, error, count }, categories, settings] = await Promise.all([
    q.order("created_at", { ascending: false }).range((page - 1) * SIZE, page * SIZE - 1),
    db.from("categories").select("id, name").order("sort_order"),
    db.from("store_settings").select("currency_symbol").single(),
  ]);
  if (error && error.code !== "PGRST103") throw new Error(error.message);
  const rows = (data ?? []) as unknown as ProductRow[];
  const href = (n: number) => `/admin/products?${new URLSearchParams({ ...(Object.fromEntries(Object.entries(p).filter(([, v]) => v)) as Record<string, string>), page: String(n) })}`;
  const filtered = !!(p.q || p.category || p.show);
  return (
    <>
      <PageHead title="Products" note={`${count ?? 0} ${count === 1 ? "piece" : "pieces"}`}>
        <Link href="/admin/products/new" className="btn btn-main">Add a product</Link>
      </PageHead>
      <ListFilters
        search="Search products"
        filters={[
          { name: "category", label: "Category", options: [["", "All categories"], ...(categories.data ?? []).map((c) => [c.id, c.name] as [string, string])] },
          { name: "show", label: "Show", options: [["", "Everything"], ["published", "In the shop"], ["hidden", "Hidden"], ["featured", "Featured"], ["out", "Sold out"], ["unpriced", "Needs a price"]] },
        ]}
      />
      <Panel flush>
        {rows.length ? <ProductTable rows={rows} symbol={settings.data?.currency_symbol ?? "Rs"} /> : <Empty title={filtered ? "Nothing matches" : "No products yet"}>{filtered ? "Try another word or show everything." : "Add your first piece and it will appear in the shop as soon as you publish it."}</Empty>}
      </Panel>
      <Pager page={page} pages={Math.ceil((count ?? 0) / SIZE)} href={href} />
    </>
  );
}
