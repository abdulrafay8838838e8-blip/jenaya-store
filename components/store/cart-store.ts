"use client";

import { useSyncExternalStore } from "react";

export type CartItem = {
  key: string;
  productId: string;
  variantId: string | null;
  quantity: number;
  customization: string;
  // What the customer saw when adding. Only for display while the server re-checks everything.
  name: string;
  slug: string;
  image: string | null;
  cutout: boolean;
  variantLabel: string | null;
  price: number;
};
type State = { items: CartItem[]; code: string | null; open: boolean };

const KEY = "jenaya-cart";
const empty: State = { items: [], code: null, open: false };
let state = empty;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (raw && Array.isArray(raw.items)) state = { ...state, items: raw.items, code: raw.code ?? null };
    else state = { ...state, items: [], code: null };
  } catch {
    // private browsing or damaged data: start with an empty cart
  }
}
function set(next: Partial<State>) {
  state = { ...state, ...next };
  try {
    localStorage.setItem(KEY, JSON.stringify({ items: state.items, code: state.code }));
  } catch {}
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  if (!loaded) {
    loaded = true;
    load();
    window.addEventListener("storage", (e) => {
      if (e.key === KEY) {
        load();
        listeners.forEach((x) => x());
      }
    });
    queueMicrotask(() => listeners.forEach((x) => x()));
  }
  listeners.add(l);
  return () => listeners.delete(l);
}

export const useCart = () => useSyncExternalStore(subscribe, () => state, () => empty);
/** False on the server and during hydration, so an empty-cart message never flashes. */
export const useCartReady = () => useSyncExternalStore(subscribe, () => loaded, () => false);

export const cart = {
  add(item: Omit<CartItem, "key">) {
    const key = [item.productId, item.variantId ?? "", item.customization.trim().toLowerCase()].join("|");
    const found = state.items.find((i) => i.key === key);
    const items = found
      ? state.items.map((i) => (i.key === key ? { ...i, quantity: Math.min(50, i.quantity + item.quantity) } : i))
      : [...state.items, { ...item, key }];
    set({ items, open: true });
  },
  quantity: (key: string, quantity: number) =>
    set({ items: state.items.map((i) => (i.key === key ? { ...i, quantity: Math.max(1, Math.min(50, quantity)) } : i)) }),
  remove: (key: string) => set({ items: state.items.filter((i) => i.key !== key) }),
  code: (code: string | null) => set({ code }),
  open: (open: boolean) => set({ open }),
  clear: () => set({ items: [], code: null, open: false }),
};

export const toLines = (items: CartItem[]) =>
  items.map((i) => ({ product_id: i.productId, variant_id: i.variantId, quantity: i.quantity, customization: i.customization }));
