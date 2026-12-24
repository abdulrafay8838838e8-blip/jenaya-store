import type { Metadata } from "next";
import { DiscountManager } from "@/components/admin/discount-manager";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Discounts" };

export default async function Discounts() {
  const { db } = await requireAdmin();
  const [{ data, error }, settings] = await Promise.all([db.from("discount_codes").select("*").order("created_at", { ascending: false }), db.from("store_settings").select("currency_symbol").single()]);
  if (error) throw new Error(error.message);
  return <DiscountManager codes={data} symbol={settings.data?.currency_symbol ?? "Rs"} now={new Date().toISOString()} />;
}
