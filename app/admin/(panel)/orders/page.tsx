import type { Metadata } from "next";
import Link from "next/link";
import { ListFilters } from "@/components/admin/list-filters";
import { Empty, OrderPill, PageHead, Pager, Panel, PayPill, td, th } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { dayTime, money } from "@/lib/format";
import { ORDER_STATUSES, type OrderStatus, PAYMENT_STATUSES, type PaymentStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Orders" };
const SIZE = 25;
type Row = { id: string; order_number: string; customer_name: string; phone: string; created_at: string; total_paisa: number; status: OrderStatus; payments: { status: PaymentStatus; payment_methods: { name: string } }; order_items: { product_name: string; variant_label: string | null; quantity: number }[] };

export default async function Orders({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { db } = await requireAdmin();
  const p = await searchParams;
  const page = Math.max(1, Number.parseInt(p.page ?? "1") || 1);
  let q = db.from("orders").select("id, order_number, customer_name, phone, created_at, total_paisa, status, payments!inner(status, method_id, payment_methods(name)), order_items(product_name, variant_label, quantity)", { count: "exact" });
  // Only letters, digits, spaces and a few safe marks can reach the filter expression
  const term = (p.q ?? "").replace(/[^\p{L}\p{N}\s@.+-]/gu, "").trim().slice(0, 60);
  if (term) {
    const digits = term.replace(/\D/g, "").replace(/^(92|0)/, "");
    const parts = [`order_number.ilike."%${term}%"`, `customer_name.ilike."%${term}%"`, `email.ilike."%${term}%"`];
    if (digits.length >= 4) parts.push(`phone.ilike."%${digits}%"`);
    q = q.or(parts.join(","));
  }
  if (p.status && p.status in ORDER_STATUSES) q = q.eq("status", p.status);
  if (p.payment && p.payment in PAYMENT_STATUSES) q = q.eq("payments.status", p.payment);
  const [{ data, error, count }, settings] = await Promise.all([q.order("created_at", { ascending: false }).range((page - 1) * SIZE, page * SIZE - 1), db.from("store_settings").select("currency_symbol").single()]);
  if (error && error.code !== "PGRST103") throw new Error(error.message);
  const rows = (data ?? []) as unknown as Row[];
  const href = (n: number) => `/admin/orders?${new URLSearchParams({ ...(Object.fromEntries(Object.entries(p).filter(([, v]) => v)) as Record<string, string>), page: String(n) })}`;
  const filtered = !!(p.q || p.status || p.payment);
  return (
    <>
      <PageHead title="Orders" note={`${count ?? 0} ${count === 1 ? "order" : "orders"}`} />
      <ListFilters
        search="Search by order number, name, phone or email"
        filters={[
          { name: "status", label: "Order status", options: [["", "Any order status"], ...Object.entries(ORDER_STATUSES)] as [string, string][] },
          { name: "payment", label: "Payment status", options: [["", "Any payment"], ...Object.entries(PAYMENT_STATUSES)] as [string, string][] },
        ]}
      />
      <Panel flush>
        {rows.length === 0 ? <Empty title={filtered ? "Nothing matches" : "No orders yet"}>{filtered ? "Try another word or status." : "New orders appear here as soon as they are placed."}</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-leaf/10"><tr><th className={th}>Order</th><th className={`${th} hidden md:table-cell`}>Customer</th><th className={`${th} hidden xl:table-cell`}>Pieces</th><th className={`${th} hidden md:table-cell`}>Payment</th><th className={th}>Status</th><th className={`${th} hidden text-right md:table-cell`}>Total</th></tr></thead>
              <tbody className="divide-y divide-leaf/10">
                {rows.map((o) => (
                  <tr key={o.id} className="relative hover:bg-mist/40">
                    <td className={`${td} whitespace-nowrap`}><Link href={`/admin/orders/${o.id}`} className="font-semibold after:absolute after:inset-0">{o.order_number}</Link><span className="block text-sm text-moss">{dayTime(o.created_at)}</span><span className="mt-1 block max-w-40 truncate text-[0.95rem] md:hidden">{o.customer_name}</span><span className="block font-semibold tabular-nums md:hidden">{money(o.total_paisa, settings.data?.currency_symbol)}</span></td>
                    <td className={`${td} hidden md:table-cell`}>{o.customer_name}<span className="block text-sm whitespace-nowrap text-moss">{o.phone}</span></td>
                    <td className={`${td} hidden min-w-52 text-[0.95rem] xl:table-cell`}>{o.order_items.slice(0, 3).map((i, n) => <span key={n} className="block">{i.quantity} x {i.product_name}{i.variant_label && `, ${i.variant_label}`}</span>)}{o.order_items.length > 3 && <span className="text-moss">and {o.order_items.length - 3} more</span>}</td>
                    <td className={`${td} hidden md:table-cell`}><PayPill status={o.payments.status} /><span className="mt-1 block text-sm whitespace-nowrap text-moss">{o.payments.payment_methods.name}</span></td>
                    <td className={td}><OrderPill status={o.status} /><span className="mt-1.5 block md:hidden"><PayPill status={o.payments.status} /></span></td>
                    <td className={`${td} hidden text-right font-semibold whitespace-nowrap tabular-nums md:table-cell`}>{money(o.total_paisa, settings.data?.currency_symbol)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <Pager page={page} pages={Math.ceil((count ?? 0) / SIZE)} href={href} />
    </>
  );
}
