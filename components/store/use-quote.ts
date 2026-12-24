"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { quoteCart } from "@/lib/actions/store";
import type { Quote } from "@/lib/types";
import { type CartItem, toLines } from "./cart-store";

/** Asks the server for live prices, stock and totals whenever the cart changes. */
export function useQuote(items: CartItem[], code: string | null, active = true) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const latest = useRef(0);
  const signature = JSON.stringify([toLines(items), code]);

  useEffect(() => {
    const [lines, c] = JSON.parse(signature) as [ReturnType<typeof toLines>, string | null];
    const run = ++latest.current;
    if (!active || !lines.length) return;
    const t = setTimeout(async () => {
      setBusy(true);
      const r = await quoteCart(lines, c).catch(() => ({ ok: false as const, message: "You seem to be offline. Your cart is safe; try again when you are connected." }));
      if (run !== latest.current) return; // a newer change is already on its way
      setBusy(false);
      if (r.ok) {
        setQuote(r.data);
        setError(null);
      } else setError(r.message);
    }, 180);
    return () => clearTimeout(t);
  }, [signature, active, tick]);

  return { quote: items.length ? quote : null, error, busy, refresh: useCallback(() => setTick((t) => t + 1), []) };
}
