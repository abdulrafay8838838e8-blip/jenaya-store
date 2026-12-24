"use client";

import { Minus, Plus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { Product, Settings } from "@/lib/types";
import { askLink } from "./ask";
import { cart, useCart } from "./cart-store";
import { Price } from "./price";

export function Quantity({ value, max, onChange, label }: { value: number; max: number; onChange: (n: number) => void; label: string }) {
  return (
    <div className="inline-flex items-center rounded-full bg-paper ring-[1.5px] ring-leaf/25 ring-inset" role="group" aria-label={label}>
      <button type="button" className="grid size-11 place-items-center rounded-full hover:bg-mist disabled:opacity-35" aria-label="One fewer" disabled={value <= 1} onClick={() => onChange(value - 1)}>
        <Minus aria-hidden className="size-4" />
      </button>
      <span className="min-w-7 text-center font-semibold tabular-nums" aria-live="polite">
        {value}
      </span>
      <button type="button" className="grid size-11 place-items-center rounded-full hover:bg-mist disabled:opacity-35" aria-label="One more" disabled={value >= max} onClick={() => onChange(value + 1)}>
        <Plus aria-hidden className="size-4" />
      </button>
    </div>
  );
}

const uniq = <T,>(a: T[]) => [...new Set(a)];

export function BuyBox({ product, settings, onAdded }: { product: Product; settings: Pick<Settings, "currency_symbol" | "whatsapp_number">; onAdded?: () => void }) {
  const variants = product.product_variants;
  const hasVariants = variants.length > 0;
  const colors = uniq(variants.map((v) => v.color_name).filter((c): c is string => !!c));
  const sizes = uniq(variants.map((v) => v.size).filter((s): s is string => !!s));
  const first = variants.find((v) => v.stock > 0) ?? variants[0];
  const [color, setColor] = useState(first?.color_name ?? null);
  const [size, setSize] = useState(first?.size ?? null);
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const { items } = useCart();

  const variant = useMemo(
    () => variants.find((v) => (!colors.length || v.color_name === color) && (!sizes.length || v.size === size)),
    [variants, colors.length, sizes.length, color, size],
  );
  const priced = !!product.effective_price_paisa;
  const stock = product.is_sold_out ? 0 : hasVariants ? (variant?.stock ?? 0) : product.stock;
  const inCart = items.filter((i) => i.productId === product.id && i.variantId === (variant?.id ?? null)).reduce((n, i) => n + i.quantity, 0);
  const left = Math.max(0, stock - inCart);
  const missing = hasVariants && !variant;
  const ask = askLink(settings, product.name);

  function add() {
    const image = product.product_images[0];
    cart.add({
      productId: product.id,
      variantId: variant?.id ?? null,
      quantity: Math.min(quantity, left),
      customization: note.trim(),
      name: product.name,
      slug: product.slug,
      image: image?.storage_path ?? null,
      cutout: image?.is_cutout ?? false,
      variantLabel: variant ? [variant.color_name, variant.size].filter(Boolean).join(", ") : null,
      price: variant?.price_paisa ?? product.effective_price_paisa ?? 0,
    });
    setQuantity(1);
    onAdded?.();
  }

  return (
    <div className="space-y-6">
      <Price product={product} symbol={settings.currency_symbol} variantPrice={variant?.price_paisa} className="text-2xl" />

      {colors.length > 0 && (
        <fieldset>
          <legend className="mb-2 font-semibold">
            Colour: <span className="font-normal">{color}</span>
          </legend>
          <div className="flex flex-wrap gap-2.5">
            {colors.map((c) => {
              const own = variants.filter((v) => v.color_name === c);
              const out = priced && own.every((v) => v.stock === 0);
              return (
                <label key={c} className="relative cursor-pointer">
                  <input type="radio" name={`color-${product.id}`} className="peer sr-only" checked={color === c} onChange={() => setColor(c)} />
                  <span
                    className="block size-11 rounded-full ring-[1.5px] ring-leaf/25 ring-offset-[3px] ring-offset-ivory transition-shadow peer-checked:ring-[3px] peer-checked:ring-leaf peer-focus-visible:outline-3 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-berry"
                    style={{ background: own[0].color_hex ?? "var(--color-cream)" }}
                  />
                  {out && <span aria-hidden className="absolute inset-x-0 top-1/2 h-[2px] -rotate-45 bg-ivory shadow-[0_0_0_1px_var(--color-leaf)]" />}
                  <span className="sr-only">
                    {c}
                    {out && ", sold out"}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      {sizes.length > 0 && (
        <fieldset>
          <legend className="mb-2 font-semibold">Size</legend>
          <div className="flex flex-wrap gap-2">
            {sizes.map((s) => (
              <label key={s} className="cursor-pointer">
                <input type="radio" name={`size-${product.id}`} className="peer sr-only" checked={size === s} onChange={() => setSize(s)} />
                <span className="grid min-h-11 min-w-14 place-items-center rounded-full bg-paper px-4 ring-[1.5px] ring-leaf/25 ring-inset peer-checked:bg-leaf peer-checked:text-ivory peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-berry">
                  {s}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {product.allows_customization && priced && (
        <div>
          <label htmlFor={`note-${product.id}`} className="mb-1.5 block font-semibold">
            Make it yours <span className="font-normal text-moss">(optional)</span>
          </label>
          <textarea id={`note-${product.id}`} className="field" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={product.customization_prompt || "Tell us the colour, name or detail you would like"} />
        </div>
      )}

      {!priced ? (
        <div>
          <Link href={ask.href} {...(ask.external && { target: "_blank", rel: "noreferrer" })} className="btn btn-main w-full sm:w-auto">
            Ask about this piece
          </Link>
          <p className="mt-3 text-moss">Tell us which one you would like and we will reply with the price and how soon it can be ready.</p>
        </div>
      ) : (
        <div>
          <p className="mb-3 font-medium" aria-live="polite">
            {missing ? (
              "This combination is not made. Choose another."
            ) : stock === 0 ? (
              <span className="text-berry">Sold out</span>
            ) : left === 0 ? (
              "You have all of the remaining pieces in your cart."
            ) : stock <= 3 ? (
              <span className="text-berry">Only {stock} left</span>
            ) : (
              "In stock"
            )}
          </p>
          <div className="flex flex-wrap gap-3">
            <Quantity value={quantity} max={Math.max(1, left)} onChange={setQuantity} label="Quantity" />
            <button type="button" className="btn btn-main flex-1 sm:min-w-56 sm:flex-none" disabled={missing || left === 0} onClick={add}>
              {stock === 0 ? "Sold out" : "Add to cart"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
