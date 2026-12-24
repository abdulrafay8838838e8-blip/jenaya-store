import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ProductForm } from "@/components/admin/product-form";
import { requireAdmin } from "@/lib/auth";
import type { Product } from "@/lib/types";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const { db } = await requireAdmin();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [product, categories, settings] = await Promise.all([
    db.from("products").select("*, product_images(*), product_variants(*), categories(name, slug)").eq("id", id).maybeSingle(),
    db.from("categories").select("id, name").order("sort_order"),
    db.from("store_settings").select("currency_symbol").single(),
  ]);
  if (product.error) throw new Error(product.error.message);
  if (!product.data) notFound();
  const p = product.data as Product;
  // A new key after each save reloads the form with exactly what the database now holds
  return <ProductForm key={p.updated_at} product={p} categories={categories.data ?? []} symbol={settings.data?.currency_symbol ?? "Rs"} />;
}
