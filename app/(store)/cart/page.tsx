import type { Metadata } from "next";
import { CartPage } from "@/components/store/cart-page";
import { getSettings } from "@/lib/data";

export const metadata: Metadata = { title: "Your cart", robots: { index: false } };

export default async function Page() {
  const settings = await getSettings();
  return (
    <div className="wrap pt-8 lg:pt-12">
      <h1>Your cart</h1>
      <CartPage symbol={settings.currency_symbol} />
    </div>
  );
}
