"use client";

import { ArrowLeft, ArrowRight, Plus, Star, Trash2, X } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { type ProductInput, deleteProduct, duplicateProduct, saveProduct } from "@/lib/actions/admin";
import { mediaUrl, slugify } from "@/lib/format";
import type { Product } from "@/lib/types";
import { Confirm, Input, MoneyInput, Select, Switch } from "./controls";
import { useSave, useToast } from "./toast";
import { PageHead, Panel } from "./ui";
import { DropZone, useUpload } from "./upload";

type Img = ProductInput["images"][number] & { key: string };
type Var = Omit<ProductInput["variants"][number], "stock" | "price_paisa"> & { key: string; stock: string; price: number | null | undefined };
const swatches: [string, string][] = [["White", "#FFFFFF"], ["Cream", "#F5EFDF"], ["Pink", "#F4C6D0"], ["Red", "#C8203A"], ["Yellow", "#F0E27A"], ["Green", "#8FAE6C"], ["Blue", "#6F9FD8"], ["Lilac", "#CDB8EA"], ["Brown", "#8A4B2A"], ["Black", "#2B2A2A"]];

export function ProductForm({ product, categories, symbol }: { product: Product | null; categories: { id: string; name: string }[]; symbol: string }) {
  const router = useRouter();
  const toast = useToast();
  const { save, saving } = useSave();
  const { upload, busy } = useUpload("products");
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [f, setF] = useState({
    name: product?.name ?? "", slug: product?.slug ?? "", category_id: product?.category_id ?? "", short_description: product?.short_description ?? "",
    description: product?.description ?? "", sku: product?.sku ?? "", tags: product?.tags.join(", ") ?? "", production_time: product?.production_time ?? "",
    allows_customization: product?.allows_customization ?? false, customization_prompt: product?.customization_prompt ?? "", is_featured: product?.is_featured ?? false,
    is_published: product?.is_published ?? false, is_sold_out: product?.is_sold_out ?? false, stock: String(product?.stock ?? 0),
  });
  const [slugTouched, setSlugTouched] = useState(!!product);
  const [price, setPrice] = useState<number | null | undefined>(product?.price_paisa || null);
  const [sale, setSale] = useState<number | null | undefined>(product?.sale_price_paisa ?? null);
  const [images, setImages] = useState<Img[]>(() => [...(product?.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order).map((i) => ({ id: i.id, storage_path: i.storage_path, alt: i.alt, is_primary: i.is_primary, is_cutout: i.is_cutout, key: i.id })));
  const [variants, setVariants] = useState<Var[]>(() => [...(product?.product_variants ?? [])].sort((a, b) => a.sort_order - b.sort_order).map((v) => ({ id: v.id, color_name: v.color_name, color_hex: v.color_hex, size: v.size, is_active: v.is_active, stock_was: v.stock, stock: String(v.stock), price: v.price_paisa, key: v.id })));
  const [drag, setDrag] = useState<number | null>(null);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function set<K extends keyof typeof f>(k: K, v: (typeof f)[K]) {
    setDirty(true);
    setF((p) => ({ ...p, [k]: v, ...(k === "name" && !slugTouched ? { slug: slugify(String(v)) } : {}) }));
  }
  const touch = <T,>(fn: (v: T) => void) => (v: T) => { setDirty(true); fn(v); };
  const move = (from: number, to: number) => { setDirty(true); setImages((l) => { const n = [...l]; const [x] = n.splice(from, 1); n.splice(to, 0, x); return n; }); };
  const setVar = (key: string, patch: Partial<Var>) => { setDirty(true); setVariants((l) => l.map((v) => (v.key === key ? { ...v, ...patch } : v))); };

  async function addImages(files: File[]) {
    const paths = await upload(files);
    if (!paths.length) return;
    setDirty(true);
    setImages((l) => [...l, ...paths.map((p, i) => ({ id: null, storage_path: p, alt: "", is_primary: l.length === 0 && i === 0, is_cutout: false, key: p }))]);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (price === undefined || sale === undefined || variants.some((v) => v.price === undefined)) return toast(false, "Check the prices. Use rupees, for example 1250.");
    if (f.is_published && images.length === 0) return toast(false, "Add at least one photo before showing this piece in the shop.");
    const input: ProductInput = {
      ...f,
      id: product?.id ?? null,
      slug: f.slug || slugify(f.name),
      category_id: f.category_id || null,
      price_paisa: price ?? 0,
      sale_price_paisa: sale,
      tags: [...new Set(f.tags.split(",").map((t) => t.trim()).filter(Boolean))],
      stock: f.stock.trim() === "" ? Number.NaN : Number(f.stock),
      stock_was: product?.stock ?? 0,
      images: images.map(({ key: _k, ...i }) => i),
      variants: variants.map(({ key: _k, price: p, stock, ...v }) => ({ ...v, price_paisa: p ?? null, stock: stock.trim() === "" ? Number.NaN : Number(stock) })),
    };
    save(() => saveProduct(input), f.is_published ? "Saved. The shop is up to date." : "Saved. This piece is hidden from the shop.", (d) => {
      setDirty(false);
      setErrors({});
      if (!product) router.replace(`/admin/products/${d.id}`);
    }, setErrors);
  }

  return (
    <form onSubmit={submit} noValidate>
      <PageHead title={product ? product.name : "Add a product"} back={{ href: "/admin/products", label: "products" }}>
        {product?.is_published && <a href={`/product/${product.slug}`} target="_blank" className="btn btn-small btn-soft">See it in the shop</a>}
        {product && <button type="button" className="btn btn-small btn-soft" disabled={saving || dirty} title={dirty ? "Save your changes first" : undefined} onClick={() => save(() => duplicateProduct(product.id), "Copied. The copy is hidden until you publish it.", (d) => router.push(`/admin/products/${d.id}`))}>Duplicate</button>}
        <button className="btn btn-small btn-main px-6" disabled={saving || busy > 0}>{saving ? "Saving" : busy ? "Uploading photos" : "Save product"}</button>
      </PageHead>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          <Panel title="About this piece">
            <div className="space-y-4">
              <Input label="Name" value={f.name} onChange={(v) => set("name", v)} error={errors.name} maxLength={140} />
              <Input label="Short description" value={f.short_description} onChange={(v) => set("short_description", v)} error={errors.short_description} hint="One line, shown under the name." maxLength={300} />
              <Input label="Full description" as="textarea" rows={6} value={f.description} onChange={(v) => set("description", v)} error={errors.description} hint="Leave an empty line between paragraphs. Start a line with - to make a list." />
            </div>
          </Panel>

          <Panel title="Photos" note="The main photo is what people see first. Drag to change the order, or use the arrows.">
            {images.length > 0 && (
              <ul className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
                {images.map((img, i) => (
                  <li key={img.key} draggable onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (drag !== null && drag !== i) move(drag, i); setDrag(null); }} onDragEnd={() => setDrag(null)} className={drag === i ? "opacity-40" : ""}>
                    <div className={`relative aspect-square cursor-grab overflow-hidden rounded-xl bg-cream ${img.is_primary ? "ring-[3px] ring-leaf" : ""}`}>
                      <Image src={mediaUrl(img.storage_path)} alt={img.alt || `Photo ${i + 1}`} fill sizes="240px" className={img.is_cutout ? "object-contain p-3" : "object-cover"} draggable={false} />
                      {img.is_primary && <span className="absolute top-2 left-2 rounded-full bg-leaf px-2.5 py-0.5 text-sm font-semibold text-ivory">Main photo</span>}
                    </div>
                    <div className="mt-1.5 flex justify-between">
                      <span className="flex">
                        <button type="button" className="grid size-9 place-items-center rounded-lg hover:bg-mist disabled:opacity-30" disabled={i === 0} aria-label={`Move photo ${i + 1} earlier`} onClick={() => move(i, i - 1)}><ArrowLeft aria-hidden className="size-4" /></button>
                        <button type="button" className="grid size-9 place-items-center rounded-lg hover:bg-mist disabled:opacity-30" disabled={i === images.length - 1} aria-label={`Move photo ${i + 1} later`} onClick={() => move(i, i + 1)}><ArrowRight aria-hidden className="size-4" /></button>
                      </span>
                      <span className="flex">
                        {!img.is_primary && <button type="button" className="grid size-9 place-items-center rounded-lg hover:bg-mist" aria-label={`Make photo ${i + 1} the main photo`} title="Make this the main photo" onClick={() => { setDirty(true); setImages((l) => l.map((x) => ({ ...x, is_primary: x.key === img.key }))); }}><Star aria-hidden className="size-4" /></button>}
                        <button type="button" className="grid size-9 place-items-center rounded-lg text-berry hover:bg-mist" aria-label={`Remove photo ${i + 1}`} title="Remove" onClick={() => { setDirty(true); setImages((l) => { const n = l.filter((x) => x.key !== img.key); if (img.is_primary && n[0]) n[0] = { ...n[0], is_primary: true }; return n; }); }}><Trash2 aria-hidden className="size-4" /></button>
                      </span>
                    </div>
                    <input aria-label={`Describe photo ${i + 1}`} placeholder="Describe this photo" maxLength={200} value={img.alt} onChange={(e) => { setDirty(true); setImages((l) => l.map((x) => (x.key === img.key ? { ...x, alt: e.target.value } : x))); }} className="field mt-1 min-h-9 rounded-lg px-2.5 py-1 text-[0.95rem]" />
                  </li>
                ))}
              </ul>
            )}
            <DropZone multiple onFiles={addImages} busy={busy} label="Add photos" />
          </Panel>

          <Panel title="Price">
            <div className="grid gap-4 sm:grid-cols-2">
              <MoneyInput label="Regular price" prefix={symbol} value={price ?? null} onValue={touch(setPrice)} error={errors.price_paisa} hint={price ? undefined : 'Leave empty to show "Ask for price".'} />
              <MoneyInput label="Sale price (optional)" prefix={symbol} value={sale ?? null} onValue={touch(setSale)} error={errors.sale_price_paisa} />
            </div>
          </Panel>

          <div id="options" className="scroll-mt-6">
            <Panel title="Stock and options" note={variants.length ? "Each option has its own stock. The total is worked out for you." : "Add options if this piece comes in different colours or sizes."}>
              {variants.length === 0 ? (
                <Input label="How many are ready to sell?" type="number" min={0} inputMode="numeric" className="max-w-56" value={f.stock} onChange={(v) => set("stock", v)} error={errors.stock} />
              ) : (
                <ul className="space-y-3">
                  {variants.map((v, i) => (
                    <li key={v.key} className="grid gap-3 rounded-xl bg-[#f7f5ec] p-4 sm:grid-cols-[1.4fr_1fr_0.8fr_1.1fr_auto] sm:items-end">
                      <div>
                        <span className="mb-1 block font-semibold" id={`c-${v.key}`}>Colour</span>
                        <span className="flex gap-2">
                          <input type="color" aria-label={`Colour swatch for option ${i + 1}`} value={v.color_hex ?? "#f5efdf"} onChange={(e) => setVar(v.key, { color_hex: e.target.value })} className="h-12 w-12 shrink-0 cursor-pointer rounded-xl border-[1.5px] border-leaf/25 bg-paper p-1" />
                          <input aria-labelledby={`c-${v.key}`} list="colours" maxLength={40} value={v.color_name ?? ""} className="field rounded-xl" onChange={(e) => { const hit = swatches.find(([n]) => n.toLowerCase() === e.target.value.toLowerCase()); setVar(v.key, { color_name: e.target.value || null, ...(hit && { color_hex: hit[1] }) }); }} />
                        </span>
                      </div>
                      <Input label="Size" maxLength={40} value={v.size ?? ""} onChange={(s) => setVar(v.key, { size: s || null })} />
                      <Input label="Stock" type="number" min={0} inputMode="numeric" value={v.stock} onChange={(s) => setVar(v.key, { stock: s })} error={errors[`variants.${i}.stock`]} />
                      <MoneyInput label="Own price" value={v.price ?? null} onValue={(p) => setVar(v.key, { price: p })} placeholder="Same" />
                      <button type="button" className="grid size-12 place-items-center rounded-xl text-berry hover:bg-mist" aria-label={`Remove option ${i + 1}`} onClick={() => { setDirty(true); setVariants((l) => l.filter((x) => x.key !== v.key)); }}><X aria-hidden className="size-5" /></button>
                    </li>
                  ))}
                </ul>
              )}
              <datalist id="colours">{swatches.map(([n]) => <option key={n} value={n} />)}</datalist>
              {errors.variants && <p className="mt-2 font-medium text-berry">{errors.variants}</p>}
              <button type="button" className="btn btn-small btn-soft mt-4" onClick={() => { setDirty(true); setVariants((l) => [...l, { id: null, key: crypto.randomUUID(), color_name: null, color_hex: null, size: null, stock: "0", stock_was: 0, price: null, is_active: true }]); }}><Plus aria-hidden className="size-4" /> Add an option</button>
            </Panel>
          </div>

          <Panel title="Made to order">
            <div className="space-y-4">
              <Switch label="Let customers ask for changes" note="Shows a box on the product page for a colour, a name or another request." checked={f.allows_customization} onChange={(v) => set("allows_customization", v)} />
              {f.allows_customization && <Input label="What should they tell you?" value={f.customization_prompt} onChange={(v) => set("customization_prompt", v)} placeholder="For example: the baby's name and your favourite colour" maxLength={200} />}
              <Input label="Time to make" value={f.production_time} onChange={(v) => set("production_time", v)} placeholder="For example: 3 to 5 days" maxLength={120} />
            </div>
          </Panel>
        </div>

        <div className="space-y-6 lg:sticky lg:top-6">
          <Panel title="Where it shows">
            <div className="space-y-4">
              <Switch label="In the shop" note={f.is_published ? "Customers can see this piece." : "Hidden from customers."} checked={f.is_published} onChange={(v) => set("is_published", v)} />
              <Switch label="Featured" note="Shown on the homepage." checked={f.is_featured} onChange={(v) => set("is_featured", v)} />
              <Switch label="Sold out" note="Stops orders without changing the stock number." checked={f.is_sold_out} onChange={(v) => set("is_sold_out", v)} />
            </div>
          </Panel>
          <Panel title="Sorting and search">
            <div className="space-y-4">
              <Select label="Category" value={f.category_id} onChange={(v) => set("category_id", v)}>
                <option value="">No category</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
              <Input label="Tags" value={f.tags} onChange={(v) => set("tags", v)} hint="Words people might search for, with commas between." error={errors.tags} />
              <Input label="SKU" value={f.sku} onChange={(v) => set("sku", v)} hint="Your own code for this piece, if you use one." error={errors.sku} />
              <Input label="Web address" value={f.slug} onChange={(v) => { setSlugTouched(true); set("slug", v.toLowerCase().replace(/\s+/g, "-")); }} hint={`Shown as /product/${f.slug || "name"}`} error={errors.slug} />
            </div>
          </Panel>
          {product && <Confirm trigger="Delete this product" title={`Delete ${product.name}?`} body="The piece and its photos will be removed for good. Past orders keep their own record of it. To take it out of the shop for a while, hide it instead." action="Delete product" onConfirm={() => save(() => deleteProduct(product.id), `${product.name} was deleted`, () => { setDirty(false); router.replace("/admin/products"); })} />}
        </div>
      </div>
    </form>
  );
}
