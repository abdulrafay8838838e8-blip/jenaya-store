import type { Metadata } from "next";
import Link from "next/link";
import { SalesChart } from "@/components/admin/sales-chart";
import { Empty, OrderPill, PageHead, Panel, PayPill, td } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { dayTime, money } from "@/lib/format";
import type { OrderStatus, PaymentStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Overview" };

type Report = {
  products: number; published: number; orders: number; pending: number; completed: number; to_verify: number; unread: number;
  revenue_paisa: number; unpaid_paisa: number;
  sales: { day: string; orders: number; total_paisa: number }[];
  best_sellers: { product_id: string | null; name: string; sold: number; total_paisa: number }[];
  low_stock: { id: string; name: string; stock: number }[];
};

export default async function Overview({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { db, admin } = await requireAdmin();
  const asked = Number((await searchParams).days);
  const days = [7, 30, 90].includes(asked) ? asked : 30;
  const [report, recent, settings, priced, methods, drafts] = await Promise.all([
    db.rpc("admin_dashboard", { p_days: days }),
    db.from("orders").select("id, order_number, customer_name, total_paisa, status, created_at, payments(status)").order("created_at", { ascending: false }).limit(6),
    db.from("store_settings").select("*").single(),
    db.from("products").select("id", { count: "exact", head: true }).eq("is_published", true).eq("price_paisa", 0),
    db.from("payment_methods").select("name").eq("is_manual", true).eq("is_enabled", false),
    db.from("content_pages").select("slug", { count: "exact", head: true }).eq("is_approved", false),
  ]);
  if (report.error || recent.error || settings.error) throw new Error((report.error ?? recent.error ?? settings.error)!.message);
  const r = report.data as Report;
  const s = settings.data;
  const m = (p: number) => money(p, s.currency_symbol);
  const todo = [
    (priced.count ?? 0) > 0 && { href: "/admin/products?show=unpriced", text: `Add prices and stock to ${priced.count} ${priced.count === 1 ? "piece" : "pieces"}`, why: 'Until then the shop shows "Ask for price".' },
    !s.shipping_confirmed && { href: "/admin/settings#delivery", text: "Set your delivery charge", why: "Delivery is free for every order right now." },
    (methods.data?.length ?? 0) > 0 && { href: "/admin/settings#payments", text: "Add your payment account numbers", why: `${methods.data!.map((x) => x.name).join(", ")} stay hidden at checkout until you do.` },
    !s.whatsapp_number && !s.contact_email && { href: "/admin/settings#contact", text: "Add your WhatsApp number or email", why: "Customers can only use the contact form for now." },
    (drafts.count ?? 0) > 0 && { href: "/admin/pages", text: `Check and approve ${drafts.count} ${drafts.count === 1 ? "page" : "pages"}`, why: "Policies show a draft notice until you approve them." },
  ].filter((t): t is { href: string; text: string; why: string } => !!t);

  const stat = (label: string, value: string | number, note?: string, href?: string) => {
    const inner = (
      <>
        <dt className="text-[0.95rem] text-moss">{label}</dt>
        <dd className="mt-1 text-[1.75rem] leading-tight font-semibold whitespace-nowrap">{value}</dd>
        {note && <dd className="mt-0.5 text-sm text-moss">{note}</dd>}
      </>
    );
    return href ? <Link href={href} className="block p-5 hover:bg-mist/50">{inner}</Link> : <div className="p-5">{inner}</div>;
  };

  return (
    <>
      <PageHead title={`Hello, ${(admin.full_name || "there").split(" ")[0]}`}>
        <Link href="/admin/products/new" className="btn btn-main">Add a product</Link>
      </PageHead>
      <div className="space-y-6">
        {(r.to_verify > 0 || r.unread > 0) && (
          <div className="flex flex-wrap gap-3">
            {r.to_verify > 0 && <Link href="/admin/orders?payment=submitted" className="rounded-2xl bg-butter px-5 py-3 font-semibold hover:underline">{r.to_verify} payment {r.to_verify === 1 ? "receipt" : "receipts"} to check</Link>}
            {r.unread > 0 && <Link href="/admin/messages" className="rounded-2xl bg-lavender px-5 py-3 font-semibold hover:underline">{r.unread} unread {r.unread === 1 ? "message" : "messages"}</Link>}
          </div>
        )}
        {todo.length > 0 && (
          <Panel title="Before you share the shop" note="Each of these disappears once it is done." flush>
            <ul className="mt-2 divide-y divide-leaf/10 border-t border-leaf/10">
              {todo.map((t) => (
                <li key={t.href}>
                  <Link href={t.href} className="block px-5 py-3.5 hover:bg-mist/50 sm:px-6"><span className="font-semibold underline decoration-yarn decoration-2 underline-offset-4">{t.text}</span><span className="block text-[0.95rem] text-moss">{t.why}</span></Link>
                </li>
              ))}
            </ul>
          </Panel>
        )}
        <Panel flush>
          <dl className="grid grid-cols-2 divide-leaf/10 md:grid-cols-3 xl:grid-cols-5 xl:divide-x">
            {stat("Revenue received", m(r.revenue_paisa), r.unpaid_paisa > 0 ? `${m(r.unpaid_paisa)} still to be paid` : "Paid orders only")}
            {stat("Orders", r.orders, undefined, "/admin/orders")}
            {stat("Pending", r.pending, "Waiting for you", "/admin/orders?status=pending")}
            {stat("Completed", r.completed, "Delivered", "/admin/orders?status=delivered")}
            {stat("Products", r.products, `${r.published} in the shop`, "/admin/products")}
          </dl>
        </Panel>
        <Panel
          title="Sales"
          note={`Value of orders placed in the last ${days} days, without cancelled ones`}
          action={
            <nav aria-label="Period" className="flex shrink-0 gap-1 rounded-full bg-cream p-1 text-[0.95rem] whitespace-nowrap">
              {[7, 30, 90].map((d) => <Link key={d} href={`/admin?days=${d}`} scroll={false} aria-current={d === days ? "true" : undefined} className="rounded-full px-3 py-1 font-medium aria-[current=true]:bg-white aria-[current=true]:shadow-sm">{d} days</Link>)}
            </nav>
          }
        >
          <SalesChart data={r.sales} symbol={s.currency_symbol} />
        </Panel>
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Best sellers" flush>
            {r.best_sellers.length === 0 ? <Empty title="No sales yet">Your most loved pieces will be listed here.</Empty> : (
              <ol className="mt-2 divide-y divide-leaf/10 border-t border-leaf/10">
                {r.best_sellers.map((b) => (
                  <li key={`${b.product_id}${b.name}`} className="flex justify-between gap-4 px-5 py-3 sm:px-6">
                    <span>{b.product_id ? <Link className="hover:underline" href={`/admin/products/${b.product_id}`}>{b.name}</Link> : b.name}</span>
                    <span className="shrink-0 text-moss tabular-nums">{b.sold} sold, {m(b.total_paisa)}</span>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
          <Panel title="Running low" note={`Pieces in the shop with ${s.low_stock_threshold} or fewer left`} flush>
            {r.low_stock.length === 0 ? <Empty title="Everything is stocked" /> : (
              <ul className="mt-2 divide-y divide-leaf/10 border-t border-leaf/10">
                {r.low_stock.map((l) => (
                  <li key={l.id} className="flex justify-between gap-4 px-5 py-3 sm:px-6"><Link href={`/admin/products/${l.id}`} className="hover:underline">{l.name}</Link><span className={l.stock === 0 ? "font-semibold text-berry" : ""}>{l.stock === 0 ? "None left" : `${l.stock} left`}</span></li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <Panel title="Latest orders" action={<Link href="/admin/orders" className="link">All orders</Link>} flush>
          {recent.data.length === 0 ? <Empty title="No orders yet">When someone checks out, their order appears here straight away.</Empty> : (
            <div className="mt-2 overflow-x-auto border-t border-leaf/10">
              <table className="w-full">
                <tbody className="divide-y divide-leaf/10">
                  {recent.data.map((o) => (
                    <tr key={o.id} className="relative hover:bg-mist/40">
                      <td className={td}><Link href={`/admin/orders/${o.id}`} className="font-semibold after:absolute after:inset-0">{o.order_number}</Link><span className="block text-sm text-moss">{dayTime(o.created_at)}</span><span className="mt-1 block max-w-40 truncate text-[0.95rem] md:hidden">{o.customer_name}</span></td>
                      <td className={`${td} hidden md:table-cell`}>{o.customer_name}</td>
                      <td className={td}><OrderPill status={o.status as OrderStatus} /><span className="mt-1.5 block font-semibold tabular-nums md:hidden">{m(o.total_paisa)}</span></td>
                      <td className={`${td} hidden md:table-cell`}><PayPill status={(o.payments as unknown as { status: PaymentStatus }).status} /></td>
                      <td className={`${td} hidden text-right font-semibold whitespace-nowrap tabular-nums md:table-cell`}>{m(o.total_paisa)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
