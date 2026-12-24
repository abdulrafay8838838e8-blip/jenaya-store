import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { OrderPill, PageHead, Panel, PayPill, td } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { day, dayTime, money, whatsappLink } from "@/lib/format";
import type { OrderStatus, PaymentStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Customer" };

export default async function Customer({ params }: { params: Promise<{ id: string }> }) {
  const { db } = await requireAdmin();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [{ data: c, error }, orders, settings] = await Promise.all([
    db.from("customer_summaries").select("*").eq("id", id).maybeSingle(),
    db.from("orders").select("id, order_number, created_at, status, total_paisa, payments(status), order_items(product_name, quantity)").eq("customer_id", id).order("created_at", { ascending: false }).limit(200),
    db.from("store_settings").select("currency_symbol").single(),
  ]);
  if (error || orders.error) throw new Error((error ?? orders.error)!.message);
  if (!c) notFound();
  const symbol = settings.data?.currency_symbol;
  return (
    <>
      <PageHead title={c.full_name} back={{ href: "/admin/customers", label: "customers" }} note={`First ordered ${day(c.created_at)}`} />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <Panel title="Orders" flush>
          <div className="mt-2 overflow-x-auto border-t border-leaf/10"><table className="w-full"><tbody className="divide-y divide-leaf/10">
            {orders.data!.map((o) => (
              <tr key={o.id} className="relative hover:bg-mist/40">
                <td className={`${td} whitespace-nowrap`}><Link href={`/admin/orders/${o.id}`} className="font-semibold after:absolute after:inset-0">{o.order_number}</Link><span className="block text-sm text-moss">{dayTime(o.created_at)}</span></td>
                <td className={`${td} text-[0.95rem]`}>{(o.order_items as { product_name: string; quantity: number }[]).map((i) => `${i.quantity} x ${i.product_name}`).join(", ")}</td>
                <td className={td}><OrderPill status={o.status as OrderStatus} /></td>
                <td className={td}><PayPill status={(o.payments as unknown as { status: PaymentStatus }).status} /></td>
                <td className={`${td} text-right font-semibold whitespace-nowrap tabular-nums`}>{money(o.total_paisa, symbol)}</td>
              </tr>
            ))}
          </tbody></table></div>
        </Panel>
        <Panel title="Details">
          <dl className="space-y-3">
            <div><dt className="text-moss">Orders</dt><dd className="font-semibold">{c.order_count}, worth {money(c.spent_paisa, symbol)}</dd></div>
            <div><dt className="text-moss">Phone</dt><dd><a href={`tel:${c.phone}`} className="hover:underline">{c.phone}</a><a href={whatsappLink(c.phone)} target="_blank" rel="noreferrer" className="block text-[0.95rem] underline underline-offset-4">Message on WhatsApp</a></dd></div>
            <div><dt className="text-moss">Email</dt><dd className="break-all"><a href={`mailto:${c.email}`} className="hover:underline">{c.email}</a></dd></div>
            <div><dt className="text-moss">Latest address</dt><dd className="whitespace-pre-line">{c.address}{"\n"}{c.city} {c.postal_code}</dd></div>
          </dl>
        </Panel>
      </div>
    </>
  );
}
