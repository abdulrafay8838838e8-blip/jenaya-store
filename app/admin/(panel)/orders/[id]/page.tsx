import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { NoteForm, OrderControls } from "@/components/admin/order-controls";
import { OrderPill, PageHead, Panel, PayPill } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { dayTime, mediaUrl, money, whatsappLink } from "@/lib/format";
import { ORDER_STATUSES, type OrderStatus, PAYMENT_STATUSES, type PaymentStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Order" };

export default async function Order({ params }: { params: Promise<{ id: string }> }) {
  const { db } = await requireAdmin();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [{ data: o, error }, { data: team }, { data: settings }] = await Promise.all([
    db.from("orders").select("*, order_items(*), payments(*, payment_methods(name, is_manual)), order_status_history(*), order_notes(*)").eq("id", id).maybeSingle(),
    db.from("profiles").select("id, full_name, email"),
    db.from("store_settings").select("currency_symbol").single(),
  ]);
  if (error) throw new Error(error.message);
  if (!o) notFound();
  const m = (p: number) => money(p, settings?.currency_symbol);
  const who = (uid: string | null) => { const t = team?.find((x) => x.id === uid); return t ? t.full_name || t.email : null; };
  const pay = o.payments as { status: PaymentStatus; reference: string | null; proof_path: string | null; submitted_at: string | null; verified_at: string | null; verified_by: string | null; payment_methods: { name: string; is_manual: boolean } };
  const proof = pay.proof_path ? (await db.storage.from("payment-proofs").createSignedUrl(pay.proof_path, 600)).data?.signedUrl : null;
  type H = { id: number; kind: string; from_status: string | null; to_status: string; changed_by: string | null; created_at: string };
  type N = { id: string; body: string; author_id: string | null; created_at: string };
  type I = { id: string; product_id: string | null; product_name: string; variant_label: string | null; image_path: string | null; customization: string; unit_price_paisa: number; quantity: number; line_total_paisa: number };
  const timeline = [
    ...(o.order_status_history as H[]).map((h) => ({ at: h.created_at, by: who(h.changed_by), text: h.kind === "payment" ? `Payment: ${PAYMENT_STATUSES[h.to_status as PaymentStatus]}` : h.from_status ? `Order: ${ORDER_STATUSES[h.to_status as OrderStatus]}` : "Order placed", note: false })),
    ...(o.order_notes as N[]).map((n) => ({ at: n.created_at, by: who(n.author_id), text: n.body, note: true })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const row = "flex justify-between gap-4";
  return (
    <>
      <PageHead title={`Order ${o.order_number}`} back={{ href: "/admin/orders", label: "orders" }} note={`Placed ${dayTime(o.created_at)}`}><OrderPill status={o.status} /><PayPill status={pay.status} /></PageHead>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_21rem]">
        <div className="space-y-6">
          <Panel title="Pieces ordered">
            <ul className="divide-y divide-leaf/10">
              {(o.order_items as I[]).map((i) => (
                <li key={i.id} className="flex gap-4 py-3.5">
                  <span className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-cream">{i.image_path && <Image src={mediaUrl(i.image_path)} alt="" fill sizes="64px" className={i.image_path.includes("/cutouts/") ? "object-contain p-1.5" : "object-cover"} />}</span>
                  <span className="min-w-0 flex-1">
                    {i.product_id ? <Link href={`/admin/products/${i.product_id}`} className="font-semibold hover:underline">{i.product_name}</Link> : <span className="font-semibold">{i.product_name}</span>}
                    {i.variant_label && <span className="block text-moss">{i.variant_label}</span>}
                    <span className="block text-[0.95rem] text-moss">{i.quantity} x {m(i.unit_price_paisa)}</span>
                    {i.customization && <span className="mt-1.5 block rounded-lg bg-butter px-3 py-1.5 break-words"><strong>Request:</strong> {i.customization}</span>}
                  </span>
                  <span className="font-semibold tabular-nums">{m(i.line_total_paisa)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-1 space-y-1.5 border-t border-leaf/10 pt-4 tabular-nums">
              <div className={row}><dt>Subtotal</dt><dd>{m(o.subtotal_paisa)}</dd></div>
              {o.discount_paisa > 0 && <div className={row}><dt>Discount ({o.discount_code})</dt><dd>-{m(o.discount_paisa)}</dd></div>}
              <div className={row}><dt>Delivery</dt><dd>{o.shipping_paisa ? m(o.shipping_paisa) : "Free"}</dd></div>
              <div className={`${row} text-lg font-semibold`}><dt>Total</dt><dd>{m(o.total_paisa)}</dd></div>
            </dl>
          </Panel>
          <Panel title="Payment" note={pay.payment_methods.name}>
            {pay.payment_methods.is_manual ? (
              pay.proof_path ? (
                <div className="grid gap-5 sm:grid-cols-[12rem_1fr]">
                  {proof ? (
                    <a href={proof} target="_blank" rel="noreferrer" className="relative grid min-h-48 place-items-center overflow-hidden rounded-xl bg-cream font-semibold underline underline-offset-4">
                      {/* A private, short-lived address, so it is shown as is and never cached by the image service */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {pay.proof_path.endsWith(".pdf") ? "Open the PDF" : <img src={proof} alt="Payment receipt" className="absolute inset-0 size-full object-cover" />}
                    </a>
                  ) : <p className="text-berry">The receipt could not be loaded. Refresh the page.</p>}
                  <dl className="space-y-2">
                    <div><dt className="text-moss">Received</dt><dd>{pay.submitted_at && dayTime(pay.submitted_at)}</dd></div>
                    <div><dt className="text-moss">Transaction ID from the customer</dt><dd className="break-words">{pay.reference || "Not given"}</dd></div>
                    <div><dt className="text-moss">Amount to match</dt><dd className="font-semibold">{m(o.total_paisa)}</dd></div>
                    {pay.verified_at && <div><dt className="text-moss">Marked as paid</dt><dd>{dayTime(pay.verified_at)}{who(pay.verified_by) && ` by ${who(pay.verified_by)}`}</dd></div>}
                    <p className="pt-1 text-[0.95rem] text-moss">Check your own account before marking this as paid. A screenshot alone is not proof that money arrived.</p>
                  </dl>
                </div>
              ) : <p>No receipt yet. The customer can upload one from their order page or the tracking page.</p>
            ) : <p>{pay.status === "verified" ? `Marked as paid${pay.verified_at ? ` on ${dayTime(pay.verified_at)}` : ""}.` : pay.status === "refunded" ? "Marked as refunded. Make sure the customer has their money back." : o.status === "cancelled" ? "This order was cancelled, so there is no cash to collect." : "Mark this as paid once the courier has handed you the cash."}</p>}
          </Panel>
          <Panel title="History and notes" note="Notes are only for your team. Customers never see them.">
            <NoteForm orderId={o.id} />
            <ol className="mt-5 space-y-3.5">
              {timeline.map((t, i) => (
                <li key={i} className={t.note ? "rounded-xl bg-butter/60 px-4 py-3" : "border-l-[3px] border-sage pl-4"}>
                  <span className={`block break-words whitespace-pre-line ${t.note ? "" : "font-medium"}`}>{t.text}</span>
                  <span className="text-sm text-moss">{dayTime(t.at)}{t.by && `, ${t.by}`}</span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
        <div className="space-y-6 lg:sticky lg:top-6">
          <Panel title="Update this order"><OrderControls id={o.id} status={o.status} payment={pay.status} number={o.order_number} /></Panel>
          <Panel title="Customer">
            <address className="space-y-3 not-italic">
              <p><span className="font-semibold">{o.customer_name}</span>{o.customer_id && <Link href={`/admin/customers/${o.customer_id}`} className="block text-[0.95rem] underline underline-offset-4">See all their orders</Link>}</p>
              <p><a href={`tel:${o.phone}`} className="block hover:underline">{o.phone}</a><a href={whatsappLink(o.phone, `Hello ${o.customer_name.split(" ")[0]}, this is Jenaya about your order ${o.order_number}.`)} target="_blank" rel="noreferrer" className="block text-[0.95rem] underline underline-offset-4">Message on WhatsApp</a><a href={`mailto:${o.email}`} className="block break-all hover:underline">{o.email}</a></p>
              <p className="whitespace-pre-line">{o.address}{"\n"}{o.city} {o.postal_code}</p>
              {o.customer_notes && <p className="rounded-lg bg-butter px-3 py-2 break-words whitespace-pre-line"><strong>Their note:</strong> {o.customer_notes}</p>}
            </address>
          </Panel>
        </div>
      </div>
    </>
  );
}
