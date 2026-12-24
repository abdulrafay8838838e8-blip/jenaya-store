"use client";

import { Copy, Star, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteProduct, duplicateProduct, patchProduct, setStock } from "@/lib/actions/admin";
import { mediaUrl, money } from "@/lib/format";
import { Confirm, Switch } from "./controls";
import { useSave } from "./toast";
import { td, th } from "./ui";

export type ProductRow = {
  id: string; name: string; slug: string; price_paisa: number; sale_price_paisa: number | null; stock: number; sku: string | null;
  is_published: boolean; is_featured: boolean; is_sold_out: boolean; categories: { name: string } | null;
  product_images: { storage_path: string; is_primary: boolean; is_cutout: boolean; sort_order: number }[]; product_variants: { id: string }[];
};

function StockCell({ row }: { row: ProductRow }) {
  const { save, saving } = useSave();
  const [v, setV] = useState(String(row.stock));
  if (row.product_variants.length) return <Link href={`/admin/products/${row.id}#options`} className="underline decoration-leaf/30 underline-offset-4">{row.stock} <span className="text-sm text-moss">across {row.product_variants.length} options</span></Link>;
  const n = Number(v);
  const changed = v !== String(row.stock) && Number.isInteger(n) && n >= 0 && v !== "";
  return (
    <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (changed) save(() => setStock(row.id, n, row.stock), `${row.name}: ${n} in stock`); }}>
      <input type="number" min={0} inputMode="numeric" aria-label={`Stock of ${row.name}`} value={v} onChange={(e) => setV(e.target.value)} className="field min-h-10 w-14 rounded-lg px-2.5 py-1 xl:w-20" />
      {changed && <button className="btn btn-small btn-main" disabled={saving}>Save</button>}
    </form>
  );
}

function Row({ row, symbol }: { row: ProductRow; symbol: string }) {
  const { save, saving } = useSave();
  const router = useRouter();
  const image = [...row.product_images].sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order)[0];
  const icon = "grid size-10 place-items-center rounded-lg hover:bg-mist";
  const price = <>{row.price_paisa === 0 ? <span className="font-medium text-berry">Needs a price</span> : row.sale_price_paisa ? <>{money(row.sale_price_paisa, symbol)} <s className="text-sm text-moss">{money(row.price_paisa, symbol)}</s></> : money(row.price_paisa, symbol)}</>;
  return (
    <tr className={saving ? "opacity-60" : ""}>
      <td className={td}>
        <Link href={`/admin/products/${row.id}`} className="group flex items-center gap-3 xl:min-w-56 xl:gap-3.5">
          <span className="relative size-11 shrink-0 sm:size-14 overflow-hidden rounded-xl bg-cream">{image && <Image src={mediaUrl(image.storage_path)} alt="" fill sizes="56px" className={image.is_cutout ? "object-contain p-1" : "object-cover"} />}</span>
          <span><span className="font-semibold group-hover:underline">{row.name}</span><span className="block text-sm text-moss">{row.categories?.name ?? "No category"}{row.sku && `, ${row.sku}`}</span><span className="mt-0.5 block text-[0.95rem] tabular-nums md:hidden">{price}</span></span>
        </Link>
      </td>
      <td className={`${td} hidden whitespace-nowrap tabular-nums md:table-cell`}>{price}</td>
      <td className={td}><StockCell key={row.stock} row={row} />{row.is_sold_out && <span className="block text-sm text-berry">Marked sold out</span>}</td>
      <td className={td}><Switch hideLabel label={`Show ${row.name} in the shop`} checked={row.is_published} disabled={saving} onChange={(v) => save(() => patchProduct(row.id, { is_published: v }), v ? `${row.name} is in the shop` : `${row.name} is hidden`)} /></td>
      <td className={`${td} hidden md:table-cell`}>
        <div className="flex justify-end">
          <button type="button" className={icon} aria-pressed={row.is_featured} aria-label={`Feature ${row.name} on the homepage`} title={row.is_featured ? "Featured" : "Feature on the homepage"} onClick={() => save(() => patchProduct(row.id, { is_featured: !row.is_featured }), row.is_featured ? "Removed from featured" : "Featured on the homepage")}><Star aria-hidden className={`size-[1.15rem] ${row.is_featured ? "fill-[#e3b53d] text-[#a97d10]" : ""}`} /></button>
          <button type="button" className={icon} aria-label={`Duplicate ${row.name}`} title="Duplicate" onClick={() => save(() => duplicateProduct(row.id), "Copied. The copy is hidden until you publish it.", (d) => router.push(`/admin/products/${d.id}`))}><Copy aria-hidden className="size-[1.1rem]" /></button>
          <Confirm trigger={<Trash2 aria-hidden className="size-[1.1rem]" />} label={`Delete ${row.name}`} className={`${icon} text-berry`} title={`Delete ${row.name}?`} body="The piece and its photos will be removed for good. Past orders keep their own record of it. To take it out of the shop for a while, hide it instead." action="Delete product" onConfirm={() => save(() => deleteProduct(row.id), `${row.name} was deleted`)} />
        </div>
      </td>
    </tr>
  );
}

export function ProductTable({ rows, symbol }: { rows: ProductRow[]; symbol: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead className="border-b border-leaf/10"><tr><th className={th}>Product</th><th className={`${th} hidden md:table-cell`}>Price</th><th className={th}>Stock</th><th className={th}>In shop</th><th className={`${th} hidden md:table-cell`}><span className="sr-only">Actions</span></th></tr></thead>
        <tbody className="divide-y divide-leaf/10">{rows.map((r) => <Row key={r.id} row={r} symbol={symbol} />)}</tbody>
      </table>
    </div>
  );
}
