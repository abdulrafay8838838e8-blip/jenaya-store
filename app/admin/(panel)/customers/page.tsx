import type { Metadata } from "next";
import Link from "next/link";
import { ListFilters } from "@/components/admin/list-filters";
import { Empty, PageHead, Pager, Panel, td, th } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { day, money } from "@/lib/format";

export const metadata: Metadata = { title: "Customers" };
const SIZE = 30;

export default async function Customers({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { db } = await requireAdmin();
  const p = await searchParams;
  const page = Math.max(1, Number.parseInt(p.page ?? "1") || 1);
  let q = db.from("customer_summaries").select("*", { count: "exact" });
  const term = (p.q ?? "").replace(/[^\p{L}\p{N}\s@.+-]/gu, "").trim().slice(0, 60);
  if (term) {
    const digits = term.replace(/\D/g, "").replace(/^(92|0)/, "");
    q = q.or([`full_name.ilike."%${term}%"`, `email.ilike."%${term}%"`, `city.ilike."%${term}%"`, ...(digits.length >= 4 ? [`phone.ilike."%${digits}%"`] : [])].join(","));
  }
  q = p.sort === "spent" ? q.order("spent_paisa", { ascending: false }) : p.sort === "orders" ? q.order("order_count", { ascending: false }) : q.order("last_order_at", { ascending: false, nullsFirst: false });
  const [{ data, error, count }, settings] = await Promise.all([q.range((page - 1) * SIZE, page * SIZE - 1), db.from("store_settings").select("currency_symbol").single()]);
  if (error && error.code !== "PGRST103") throw new Error(error.message);
  const rows = data ?? [];
  return (
    <>
      <PageHead title="Customers" note={`${count ?? 0} ${count === 1 ? "person has" : "people have"} ordered. They are matched by phone number.`} />
      <ListFilters search="Search by name, phone, email or city" filters={[{ name: "sort", label: "Sort", options: [["", "Most recent"], ["spent", "Highest spending"], ["orders", "Most orders"]] }]} />
      <Panel flush>
        {rows.length === 0 ? <Empty title={term ? "Nobody matches" : "No customers yet"}>{term ? "Try part of a name or phone number." : "People are added here when they place their first order."}</Empty> : (
          <div className="overflow-x-auto"><table className="w-full">
            <thead className="border-b border-leaf/10"><tr><th className={th}>Name</th><th className={th}>Contact</th><th className={th}>City</th><th className={th}>Orders</th><th className={th}>Last order</th><th className={`${th} text-right`}>Total spending</th></tr></thead>
            <tbody className="divide-y divide-leaf/10">
              {rows.map((c) => (
                <tr key={c.id} className="relative hover:bg-mist/40">
                  <td className={td}><Link href={`/admin/customers/${c.id}`} className="font-semibold after:absolute after:inset-0">{c.full_name}</Link></td>
                  <td className={td}><span className="whitespace-nowrap">{c.phone}</span><span className="block text-sm text-moss">{c.email}</span></td>
                  <td className={td}>{c.city}</td>
                  <td className={td}>{c.order_count}</td>
                  <td className={`${td} whitespace-nowrap`}>{c.last_order_at && day(c.last_order_at)}</td>
                  <td className={`${td} text-right font-semibold whitespace-nowrap tabular-nums`}>{money(c.spent_paisa, settings.data?.currency_symbol)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Panel>
      <Pager page={page} pages={Math.ceil((count ?? 0) / SIZE)} href={(n) => `/admin/customers?${new URLSearchParams({ ...(p.q && { q: p.q }), ...(p.sort && { sort: p.sort }), page: String(n) })}`} />
    </>
  );
}
