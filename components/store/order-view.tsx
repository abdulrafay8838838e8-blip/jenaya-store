import { Check } from "lucide-react";
import Image from "next/image";
import { dayTime, mediaUrl, money } from "@/lib/format";
import { type CustomerOrder, ORDER_STATUSES, type OrderStatus } from "@/lib/types";
import { ProofUpload } from "./proof-upload";

const steps: OrderStatus[] = ["pending", "confirmed", "in_production", "ready", "shipped", "delivered"];
const words: Record<OrderStatus, string> = {
  pending: "We have your order",
  confirmed: "Confirmed",
  in_production: "Being made",
  ready: "Ready to send",
  shipped: "On its way",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export function Progress({ order }: { order: CustomerOrder }) {
  const when = (s: OrderStatus) => [...order.history].reverse().find((h) => h.status === s)?.at;
  if (order.status === "cancelled")
    return (
      <p className="rounded-3xl bg-pink px-6 py-5">
        <strong>This order was cancelled</strong>
        {when("cancelled") && ` on ${dayTime(when("cancelled")!)}`}. If you did not expect this, please message us.
      </p>
    );
  const at = steps.indexOf(order.status);
  return (
    <ol className="grid gap-0 sm:grid-cols-6" aria-label={`Order status: ${ORDER_STATUSES[order.status]}`}>
      {steps.map((s, i) => {
        const done = i <= at;
        return (
          <li key={s} aria-current={i === at ? "step" : undefined} className="relative flex gap-4 pb-6 last:pb-0 sm:block sm:pb-0">
            {i < steps.length - 1 && <span aria-hidden className={`absolute top-9 bottom-0 left-[1.05rem] w-[3px] rounded sm:top-[1.05rem] sm:right-0 sm:bottom-auto sm:left-10 sm:h-[3px] sm:w-auto ${i < at ? "bg-sage" : "bg-leaf/12"}`} />}
            <span className={`relative grid size-9 shrink-0 place-items-center rounded-full ${done ? "bg-leaf text-ivory" : "bg-cream"}`}>{done && <Check aria-hidden className="size-4" strokeWidth={3} />}</span>
            <span className="sm:mt-2.5 sm:block sm:pr-3">
              <span className={`block leading-snug ${i === at ? "font-semibold" : done ? "" : "text-moss"}`}>{words[s]}</span>
              {done && when(s) && <span className="block text-sm text-moss">{dayTime(when(s)!)}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function PaymentPanel({ order, token, symbol }: { order: CustomerOrder; token: string; symbol: string }) {
  const p = order.payment;
  if (order.status === "cancelled") return null;
  if (!p.is_manual)
    return (
      <p className="rounded-3xl bg-mist px-6 py-5">
        <strong>{p.name}.</strong> {p.status === "verified" ? "Payment received, thank you." : p.method === "cod" ? `Please keep ${money(order.total_paisa, symbol)} ready for the courier.` : p.instructions}
      </p>
    );
  if (p.status === "verified") return <p className="rounded-3xl bg-mist px-6 py-5"><strong>Payment received.</strong> We have checked your {p.name} payment. Thank you.</p>;
  if (p.status === "refunded") return <p className="rounded-3xl bg-mist px-6 py-5"><strong>Refunded.</strong> Your {p.name} payment has been returned.</p>;
  return (
    <section className="rounded-tile bg-butter p-6 sm:p-8">
      <h2 className="text-[1.8rem]">{p.status === "submitted" ? "We are checking your payment" : `Pay ${money(order.total_paisa, symbol)} by ${p.name}`}</h2>
      {p.status === "submitted" && <p className="mt-2">Your receipt arrived. A person checks each one, so this can take a little while. You can send a clearer one below if you need to.</p>}
      {p.status === "rejected" && <p className="mt-2 font-semibold text-berry">We could not match your last receipt to a payment. Please check the details and send it again.</p>}
      {p.status !== "submitted" && p.instructions && <p className="mt-2 whitespace-pre-line">{p.instructions}</p>}
      <dl className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-3">
        {[["Account name", p.account_title], ["Account number", p.account_number], ["Payment reference", order.order_number]].filter(([, v]) => v).map(([k, v]) => (
          <div key={k}>
            <dt className="text-[0.95rem] text-moss">{k}</dt>
            <dd className="text-lg font-semibold break-words select-all">{v}</dd>
          </div>
        ))}
      </dl>
      <ProofUpload number={order.order_number} token={token} again={p.status === "submitted"} />
    </section>
  );
}

export function OrderSummary({ order, symbol }: { order: CustomerOrder; symbol: string }) {
  const row = "flex justify-between gap-4";
  return (
    <section>
      <h2 className="text-[1.8rem]">What you ordered</h2>
      <ul className="mt-3 divide-y divide-leaf/12">
        {order.items.map((i, n) => (
          <li key={n} className="flex items-center gap-4 py-4">
            <span className="relative size-16 shrink-0 overflow-hidden rounded-2xl bg-cream">{i.image_path && <Image src={mediaUrl(i.image_path)} alt="" fill sizes="64px" className={i.image_path.includes("/cutouts/") ? "object-contain p-1.5" : "object-cover"} />}</span>
            <span className="min-w-0 flex-1">
              {i.quantity} x {i.name}
              {i.variant_label && <span className="block text-[0.95rem] text-moss">{i.variant_label}</span>}
              {i.customization && <span className="block text-[0.95rem] break-words text-moss">Your request: {i.customization}</span>}
            </span>
            <span className="tabular-nums">{money(i.line_total_paisa, symbol)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-2 space-y-2 border-t border-leaf/12 pt-4 tabular-nums">
        <div className={row}><dt>Subtotal</dt><dd>{money(order.subtotal_paisa, symbol)}</dd></div>
        {order.discount_paisa > 0 && <div className={`${row} text-berry`}><dt>Discount ({order.discount_code})</dt><dd>-{money(order.discount_paisa, symbol)}</dd></div>}
        <div className={row}><dt>Delivery</dt><dd>{order.shipping_paisa ? money(order.shipping_paisa, symbol) : "Free"}</dd></div>
        <div className={`${row} text-xl font-semibold`}><dt>Total</dt><dd>{money(order.total_paisa, symbol)}</dd></div>
      </dl>
    </section>
  );
}
