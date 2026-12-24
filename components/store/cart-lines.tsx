"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { mediaUrl, money } from "@/lib/format";
import type { Quote, QuoteLine } from "@/lib/types";
import { Quantity } from "./buy-box";
import { type CartItem, cart } from "./cart-store";
import { tint } from "./picture";

function problem(line: QuoteLine | undefined) {
  switch (line?.state) {
    case "unavailable":
      return "This piece is no longer in the shop. Remove it to continue.";
    case "sold_out":
      return "This piece has just sold out. Remove it to continue.";
    case "insufficient_stock":
      return `Only ${line.available} left. Lower the quantity to continue.`;
    case "choose_option":
      return "This option is no longer available. Remove it and choose another.";
  }
}

export function CartLines({ items, quote, symbol }: { items: CartItem[]; quote: Quote | null; symbol: string }) {
  return (
    <ul className="divide-y divide-leaf/12">
      {items.map((item) => {
        const line = quote?.lines.find((l) => l.product_id === item.productId && (l.variant_id ?? null) === item.variantId && l.customization === item.customization) ??
          quote?.lines.find((l) => l.product_id === item.productId && l.state !== "ok");
        const price = line?.unit_price_paisa ?? item.price;
        const issue = problem(line);
        return (
          <li key={item.key} className="flex gap-4 py-5">
            <Link href={`/product/${item.slug}`} className={`relative size-24 shrink-0 overflow-hidden rounded-2xl ${tint(item.slug)}`} tabIndex={-1} aria-hidden>
              {item.image && <Image src={mediaUrl(item.image)} alt="" fill sizes="96px" className={item.cutout ? "object-contain p-2" : "object-cover"} />}
            </Link>
            <div className="min-w-0 flex-1">
              <div className="flex justify-between gap-3">
                <Link href={`/product/${item.slug}`} className="font-display text-xl leading-tight hover:underline">
                  {item.name}
                </Link>
                <span className="shrink-0 font-semibold tabular-nums">{money(price * item.quantity, symbol)}</span>
              </div>
              {item.variantLabel && <p className="text-moss">{item.variantLabel}</p>}
              {item.customization && <p className="text-[0.95rem] break-words text-moss">Your request: {item.customization}</p>}
              {issue && (
                <p role="alert" className="mt-1 font-medium text-berry">
                  {issue}
                </p>
              )}
              <div className="mt-3 flex items-center justify-between">
                <Quantity value={item.quantity} max={Math.max(line?.available || 50, item.quantity)} onChange={(n) => cart.quantity(item.key, n)} label={`Quantity of ${item.name}`} />
                <button type="button" className="min-h-11 px-2 text-[0.95rem] underline decoration-leaf/40 underline-offset-4 hover:decoration-leaf" onClick={() => cart.remove(item.key)} aria-label={`Remove ${item.name}`}>
                  Remove
                </button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function discountMessage(d: Quote["discount"], symbol: string) {
  switch (d?.state) {
    case "not_found":
      return `We do not recognise the code ${d.code}.`;
    case "expired":
      return `The code ${d.code} has expired.`;
    case "used_up":
      return `The code ${d.code} has been used up.`;
    case "min_order":
      return `The code ${d.code} works on orders of ${money(d.min_order_paisa ?? 0, symbol)} or more.`;
  }
}

export function DiscountForm({ quote, code, busy, symbol }: { quote: Quote | null; code: string | null; busy: boolean; symbol: string }) {
  const [value, setValue] = useState("");
  const applied = quote?.discount?.state === "applied" && quote.discount.code === code;
  if (applied)
    return (
      <p className="flex items-center justify-between rounded-2xl bg-mist px-4 py-2">
        <span>
          Code <strong>{code}</strong> applied
        </span>
        <button type="button" className="min-h-11 px-2 underline underline-offset-4" onClick={() => cart.code(null)}>
          Remove
        </button>
      </p>
    );
  const message = code && !busy && quote?.discount?.code === code ? discountMessage(quote.discount, symbol) : null;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const c = value.trim().toUpperCase();
        if (c) cart.code(c);
      }}
    >
      <label htmlFor="discount" className="mb-1.5 block font-semibold">
        Discount code
      </label>
      <div className="flex gap-2">
        <input id="discount" className="field uppercase" value={value} onChange={(e) => setValue(e.target.value)} maxLength={30} autoComplete="off" aria-invalid={message ? true : undefined} aria-describedby={message ? "discount-e" : undefined} />
        <button className="btn btn-soft" disabled={busy}>
          Apply
        </button>
      </div>
      {message && (
        <p id="discount-e" role="alert" className="mt-1.5 font-medium text-berry">
          {message}{" "}
          <button type="button" className="underline underline-offset-4" onClick={() => cart.code(null)}>
            Clear it
          </button>
        </p>
      )}
    </form>
  );
}

export function Totals({ quote, busy, symbol }: { quote: Quote | null; busy: boolean; symbol: string }) {
  if (!quote) return <div className="skeleton h-28" aria-label="Working out your total" />;
  const row = "flex justify-between gap-4";
  const threshold = quote.free_shipping_threshold_paisa;
  const toFree = threshold ? threshold - (quote.subtotal_paisa - quote.discount_paisa) : 0;
  return (
    <div className={busy ? "opacity-55 transition-opacity" : "transition-opacity"} aria-busy={busy}>
      <dl className="space-y-2 tabular-nums">
        <div className={row}>
          <dt>Subtotal</dt>
          <dd>{money(quote.subtotal_paisa, symbol)}</dd>
        </div>
        {quote.discount_paisa > 0 && (
          <div className={`${row} text-berry`}>
            <dt>Discount</dt>
            <dd>-{money(quote.discount_paisa, symbol)}</dd>
          </div>
        )}
        <div className={row}>
          <dt>Delivery</dt>
          <dd>{quote.shipping_paisa === 0 ? "Free" : money(quote.shipping_paisa, symbol)}</dd>
        </div>
        <div className={`${row} border-t border-leaf/15 pt-3 text-xl font-semibold`}>
          <dt>Total</dt>
          <dd data-testid="total">{money(quote.total_paisa, symbol)}</dd>
        </div>
      </dl>
      {toFree > 0 && quote.shipping_paisa > 0 && <p className="mt-3 text-[0.95rem] text-moss">Add {money(toFree, symbol)} more for free delivery.</p>}
    </div>
  );
}
