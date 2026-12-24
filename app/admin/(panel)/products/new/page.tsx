import type { Metadata } from "next";
import { ProductForm } from "@/components/admin/product-form";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Add a product" };

export default async function NewProduct() {
  const { db } = await requireAdmin();
  const [categories, settings] = await Promise.all([db.from("categories").select("id, name").order("sort_order"), db.from("store_settings").select("currency_symbol").single()]);
  return <ProductForm product={null} categories={categories.data ?? []} symbol={settings.data?.currency_symbol ?? "Rs"} />;
}
