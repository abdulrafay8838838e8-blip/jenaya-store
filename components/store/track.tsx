"use client";

import { useState, useTransition } from "react";
import { Field } from "@/components/ui/form";
import { trackOrder } from "@/lib/actions/store";
import type { CustomerOrder } from "@/lib/types";
import { OrderSummary, PaymentPanel, Progress } from "./order-view";

export function Track({ symbol }: { symbol: string }) {
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <form
        className="mt-8 grid items-end gap-4 rounded-tile bg-cream p-6 sm:grid-cols-[1fr_1fr_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          start(async () => {
            const r = await trackOrder(String(f.get("number")), String(f.get("phone"))).catch(() => ({ ok: false as const, message: "You seem to be offline. Try again in a moment." }));
            setOrder(r.ok ? r.data : null);
            setError(r.ok ? null : r.message);
          });
        }}
      >
        <Field label="Order number" name="number" placeholder="JEN-XXXXXXX" autoComplete="off" autoCapitalize="characters" required />
        <Field label="Phone number" name="phone" type="tel" autoComplete="tel" required />
        <button className="btn btn-main" disabled={pending}>{pending ? "Looking" : "Find my order"}</button>
      </form>
      <div aria-live="polite">
        {error && <p role="alert" className="mt-6 rounded-3xl bg-pink px-6 py-4 font-medium">{error}</p>}
        {order && (
          <div className="mt-12 space-y-12">
            <h2>Order {order.order_number}</h2>
            <Progress order={order} />
            <PaymentPanel key={order.payment.status} order={order} token={order.access_token!} symbol={symbol} />
            <OrderSummary order={order} symbol={symbol} />
          </div>
        )}
      </div>
    </>
  );
}
