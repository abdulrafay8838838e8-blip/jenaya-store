"use client";

import Link from "next/link";
import { EmptyCart } from "./cart-drawer";
import { CartLines, DiscountForm, Totals } from "./cart-lines";
import { useCart, useCartReady } from "./cart-store";
import { useQuote } from "./use-quote";

export function CartPage({ symbol }: { symbol: string }) {
  const { items, code } = useCart();
  const ready = useCartReady();
  const { quote, error, busy, refresh } = useQuote(items, code);
  if (!ready) return <div className="skeleton mt-8 h-72" aria-label="Loading your cart" />;
  if (!items.length) return <EmptyCart />;
  const blocked = !!quote && !quote.can_checkout;
  return (
    <div className="mt-6 grid items-start gap-10 lg:grid-cols-[1fr_24rem] lg:gap-16">
      <CartLines items={items} quote={quote} symbol={symbol} />
      <aside aria-label="Order total" className="space-y-6 rounded-tile bg-cream p-6 lg:sticky lg:top-28">
        <DiscountForm quote={quote} code={code} busy={busy} symbol={symbol} />
        {error ? (
          <div role="alert">
            <p className="font-medium text-berry">{error}</p>
            <button type="button" className="btn btn-small btn-soft mt-3" onClick={refresh}>
              Try again
            </button>
          </div>
        ) : (
          <Totals quote={quote} busy={busy} symbol={symbol} />
        )}
        {blocked ? (
          <p role="alert" className="font-medium text-berry">
            Sort out the marked pieces above, then check out.
          </p>
        ) : (
          <Link href="/checkout" className="btn btn-main w-full">
            Check out
          </Link>
        )}
        <Link href="/shop" className="link block text-center">
          Continue shopping
        </Link>
      </aside>
    </div>
  );
}
