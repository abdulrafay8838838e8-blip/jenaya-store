import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { OrderSummary, PaymentPanel, Progress } from "@/components/store/order-view";
import { getSettings } from "@/lib/data";
import { publicClient } from "@/lib/supabase/public";
import type { CustomerOrder } from "@/lib/types";

export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false } };

export default async function OrderPage({ params, searchParams }: { params: Promise<{ number: string }>; searchParams: Promise<{ t?: string }> }) {
  const [{ number }, { t }] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(t).success) notFound();
  const [{ data, error }, settings] = await Promise.all([publicClient().rpc("get_order", { p_number: number.slice(0, 20), p_token: t }), getSettings()]);
  if (error) throw new Error(`Could not load the order: ${error.message}`);
  if (!data) notFound();
  const order = data as CustomerOrder;
  const d = order.delivery!;
  return (
    <div className="wrap max-w-[1000px] pt-10 lg:pt-16">
      <h1>Thank you, {order.first_name}</h1>
      <p className="mt-4 text-lg">
        Your order number is <strong data-testid="order-number" className="select-all">{order.order_number}</strong>. Keep it, with your phone number, to <Link href="/track" className="link">track your order</Link>.
      </p>
      <div className="mt-10 space-y-12">
        <PaymentPanel order={order} token={t!} symbol={settings.currency_symbol} />
        <Progress order={order} />
        <div className="grid gap-12 md:grid-cols-[1.5fr_1fr]">
          <OrderSummary order={order} symbol={settings.currency_symbol} />
          <section>
            <h2 className="text-[1.8rem]">Delivering to</h2>
            <address className="mt-3 not-italic">
              {d.name}<br />
              <span className="whitespace-pre-line">{d.address}</span><br />
              {d.city}{d.postal_code && ` ${d.postal_code}`}<br />
              {d.phone}<br />
              {d.email}
            </address>
          </section>
        </div>
        <Link href="/shop" className="btn btn-soft">Back to the shop</Link>
      </div>
    </div>
  );
}
