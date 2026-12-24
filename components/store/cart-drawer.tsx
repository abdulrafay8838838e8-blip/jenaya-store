"use client";

import { ShoppingBag } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Dialog } from "@/components/ui/dialog";
import { CartLines, Totals } from "./cart-lines";
import { cart, useCart } from "./cart-store";
import { useQuote } from "./use-quote";

export function CartButton() {
  const { items } = useCart();
  const count = items.reduce((n, i) => n + i.quantity, 0);
  return (
    <button type="button" onClick={() => cart.open(true)} className="relative grid size-11 place-items-center rounded-full hover:bg-mist" aria-label={`Open cart, ${count} ${count === 1 ? "piece" : "pieces"}`}>
      <ShoppingBag aria-hidden className="size-[1.35rem]" strokeWidth={1.8} />
      {count > 0 && <span className="absolute top-0.5 right-0 grid min-w-5 place-items-center rounded-full bg-berry px-1 text-xs leading-5 font-bold text-ivory">{count}</span>}
    </button>
  );
}

export function EmptyCart({ onLeave }: { onLeave?: () => void }) {
  return (
    <div className="mx-auto max-w-sm px-6 py-14 text-center">
      <Image src="/assets/yarn.svg" alt="" width={150} height={140} unoptimized className="mx-auto" />
      <h2 className="mt-5 text-3xl">Nothing in here yet</h2>
      <p className="mt-2 mb-6 text-moss">Find a plushie, a bag or a little charm to take home.</p>
      <Link href="/shop" className="btn btn-main" onClick={onLeave}>
        Go to the shop
      </Link>
    </div>
  );
}

export function CartDrawer({ symbol }: { symbol: string }) {
  const { items, code, open } = useCart();
  const { quote, error, busy } = useQuote(items, code, open);
  const path = usePathname();
  useEffect(() => cart.open(false), [path]);
  const close = () => cart.open(false);
  return (
    <Dialog open={open} onClose={close} label="Your cart" side="right">
      <h2 className="px-6 pt-5 pb-3 text-3xl">Your cart</h2>
      {items.length === 0 ? (
        <EmptyCart onLeave={close} />
      ) : (
        <>
          <div className="flex-1 overflow-y-auto px-6">
            <CartLines items={items} quote={quote} symbol={symbol} />
          </div>
          <div className="space-y-4 border-t border-leaf/12 bg-cream px-6 py-5">
            {error ? <p role="alert" className="font-medium text-berry">{error}</p> : <Totals quote={quote} busy={busy} symbol={symbol} />}
            <div className="grid grid-cols-2 gap-3">
              <Link href="/cart" onClick={close} className="btn btn-soft px-3">
                View cart
              </Link>
              <Link href="/checkout" onClick={close} className="btn btn-main px-3" aria-disabled={quote ? !quote.can_checkout : undefined}>
                Check out
              </Link>
            </div>
          </div>
        </>
      )}
    </Dialog>
  );
}
