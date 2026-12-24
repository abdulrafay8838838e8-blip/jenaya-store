import type { Metadata } from "next";
import { CategoryManager } from "@/components/admin/category-manager";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Categories" };

export default async function Categories() {
  const { db } = await requireAdmin();
  const { data, error } = await db.from("categories").select("*, products(count)").order("sort_order").order("name");
  if (error) throw new Error(error.message);
  return <CategoryManager categories={data.map(({ products, ...c }) => ({ ...c, count: (products as { count: number }[])[0]?.count ?? 0 }))} />;
}
