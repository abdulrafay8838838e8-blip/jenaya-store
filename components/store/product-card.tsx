"use client";

import { Eye, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import type { Product, Settings } from "@/lib/types";
import { BuyBox } from "./buy-box";
import { cart, useCart } from "./cart-store";
import { Picture, tint } from "./picture";
import { Price } from "./price";

export type CardSettings = Pick<Settings, "currency_symbol" | "whatsapp_number">;

export function ProductCard({ product, settings, eager }: { product: Product; settings: CardSettings; eager?: boolean }) {
  const [open, setOpen] = useState(false);
  const { items } = useCart();
  const image = product.product_images[0];
  const priced = !!product.effective_price_paisa;
  const inCart = items.filter((i) => i.productId === product.id).reduce((n, i) => n + i.quantity, 0);
  const simple = !product.product_variants.length && !product.allows_customization;
  const canAdd = product.is_available && (!simple || product.stock > inCart);

  function add() {
    if (!simple) return setOpen(true);
    cart.add({ productId: product.id, variantId: null, quantity: 1, customization: "", name: product.name, slug: product.slug, image: image?.storage_path ?? null, cutout: image?.is_cutout ?? false, variantLabel: null, price: product.effective_price_paisa! });
  }

  return (
    <article className="group relative">
      <div className={`relative aspect-[4/5] overflow-hidden rounded-tile ${tint(product.slug)}`}>
        <div className="absolute inset-0 transition-transform duration-500 ease-soft group-hover:scale-[1.04] group-hover:-rotate-1">
          <Picture image={image} name={product.name} sizes="(min-width: 1024px) 290px, (min-width: 640px) 33vw, 50vw" eager={eager} />
        </div>
        {priced && !product.is_available && <span className="absolute top-3 left-3 rounded-full bg-paper px-3 py-1 text-sm font-semibold">Sold out</span>}
        {product.is_available && product.sale_price_paisa && <span className="absolute top-3 left-3 rounded-full bg-berry px-3 py-1 text-sm font-semibold text-ivory">On sale</span>}
        {/* Above the card's own link, and always visible on touch screens */}
        <div className="absolute inset-x-3 bottom-3 z-10 flex justify-end gap-2 transition duration-200 lg:translate-y-1 lg:opacity-0 lg:group-focus-within:translate-y-0 lg:group-focus-within:opacity-100 lg:group-hover:translate-y-0 lg:group-hover:opacity-100">
          <button type="button" onClick={() => setOpen(true)} className="grid size-11 place-items-center rounded-full bg-paper text-leaf shadow-lift hover:bg-mist" aria-label={`Quick view of ${product.name}`} title="Quick view">
            <Eye aria-hidden className="size-5" />
          </button>
          {priced && (
            <button type="button" onClick={add} disabled={!canAdd} className="grid size-11 place-items-center rounded-full bg-leaf text-ivory shadow-lift hover:bg-[#465c40] disabled:bg-moss/60" aria-label={`Add ${product.name} to cart`} title="Add to cart">
              <Plus aria-hidden className="size-5" />
            </button>
          )}
        </div>
      </div>
      <div className="mt-3.5 px-1">
        <h3 className="text-[1.3rem] leading-tight sm:text-[1.45rem]">
          <Link href={`/product/${product.slug}`} className="after:absolute after:inset-0 after:rounded-tile">
            {product.name}
          </Link>
        </h3>
        <Price product={product} symbol={settings.currency_symbol} className="mt-1" />
      </div>
      <Dialog open={open} onClose={() => setOpen(false)} label={product.name}>
        <div className="grid overflow-y-auto sm:grid-cols-2">
          <div className={`relative aspect-square sm:aspect-auto sm:min-h-[30rem] ${tint(product.slug)}`}>
            <Picture image={image} name={product.name} sizes="(min-width: 640px) 460px, 94vw" />
          </div>
          <div className="p-6 sm:p-9 sm:pt-14">
            <h2 className="text-3xl">{product.name}</h2>
            {product.short_description && <p className="mt-2 mb-5 text-moss">{product.short_description}</p>}
            <BuyBox product={product} settings={settings} onAdded={() => setOpen(false)} />
            <Link href={`/product/${product.slug}`} className="link mt-6 inline-block">
              See all details
            </Link>
          </div>
        </div>
      </Dialog>
    </article>
  );
}
