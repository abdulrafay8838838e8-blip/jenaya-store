import type { Metadata } from "next";
import { Checkout } from "@/components/store/checkout";
import { getPaymentMethods, getSettings } from "@/lib/data";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function Page() {
  const [settings, methods] = await Promise.all([getSettings(), getPaymentMethods()]);
  return (
    <div className="wrap pt-8 lg:pt-12">
      <h1>Checkout</h1>
      <Checkout symbol={settings.currency_symbol} policy={settings.order_policy} methods={methods.map(({ id, name, description }) => ({ id, name, description }))} />
    </div>
  );
}
