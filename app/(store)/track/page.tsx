import type { Metadata } from "next";
import { Track } from "@/components/store/track";
import { getSettings } from "@/lib/data";

export const metadata: Metadata = { title: "Track your order", description: "See where your Jenaya order is." };

export default async function Page() {
  const settings = await getSettings();
  return (
    <div className="wrap max-w-[1000px] pt-10 lg:pt-16">
      <h1>Track your order</h1>
      <p className="mt-4 text-lg text-moss">Enter the order number we gave you and the phone number you used at checkout.</p>
      <Track symbol={settings.currency_symbol} />
    </div>
  );
}
