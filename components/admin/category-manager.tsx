"use client";

import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { deleteCategory, saveCategory } from "@/lib/actions/admin";
import { mediaUrl, slugify } from "@/lib/format";
import type { Category } from "@/lib/types";
import { Confirm, Input, Switch } from "./controls";
import { useSave } from "./toast";
import { Empty, PageHead, Panel, Pill } from "./ui";
import { SingleImage } from "./upload";

type Row = Category & { count: number };

function Editor({ row, order, onDone }: { row: Row | null; order: number; onDone: () => void }) {
  const { save, saving } = useSave();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [v, setV] = useState({ name: row?.name ?? "", slug: row?.slug ?? "", description: row?.description ?? "", image_path: row?.image_path ?? null, is_visible: row?.is_visible ?? true });
  const [own, setOwn] = useState(!!row);
  return (
    <form
      className="space-y-5 overflow-y-auto p-7 sm:p-9"
      onSubmit={(e) => {
        e.preventDefault();
        save(() => saveCategory({ ...v, id: row?.id ?? null, sort_order: row?.sort_order ?? order }), row ? "Category saved" : "Category added", onDone, setErrors);
      }}
    >
      <h2 className="pr-10 text-3xl">{row ? "Edit category" : "Add a category"}</h2>
      <Input label="Name" value={v.name} error={errors.name} maxLength={80} onChange={(name) => setV((p) => ({ ...p, name, ...(!own && { slug: slugify(name) }) }))} />
      <Input label="Description" value={v.description} error={errors.description} maxLength={300} onChange={(description) => setV((p) => ({ ...p, description }))} />
      <Input label="Web address" value={v.slug} error={errors.slug} hint={`Shown as /shop?category=${v.slug || "name"}`} onChange={(slug) => { setOwn(true); setV((p) => ({ ...p, slug })); }} />
      <SingleImage folder="categories" label="Picture" path={v.image_path} onChange={(image_path) => setV((p) => ({ ...p, image_path }))} />
      <Switch label="Show in the shop" checked={v.is_visible} onChange={(is_visible) => setV((p) => ({ ...p, is_visible }))} />
      <button className="btn btn-main" disabled={saving}>{saving ? "Saving" : "Save category"}</button>
    </form>
  );
}

export function CategoryManager({ categories }: { categories: Row[] }) {
  const { save, saving } = useSave();
  const [edit, setEdit] = useState<Row | "new" | null>(null);
  const strip = ({ count: _c, id, name, slug, description, image_path, is_visible }: Row) => ({ id, name, slug, description, image_path, is_visible });
  const swap = (a: number, b: number) =>
    save(async () => {
      const list = [...categories];
      [list[a], list[b]] = [list[b], list[a]];
      let last: Awaited<ReturnType<typeof saveCategory>> = { ok: true, data: undefined };
      for (const [i, c] of list.entries()) if (c.sort_order !== i + 1) { last = await saveCategory({ ...strip(c), sort_order: i + 1 }); if (!last.ok) return last; }
      return last;
    }, "Order updated");
  const icon = "grid size-10 place-items-center rounded-lg hover:bg-mist disabled:opacity-30";
  return (
    <>
      <PageHead title="Categories" note="These appear in the menu, on the homepage and in the shop, in this order."><button type="button" className="btn btn-main" onClick={() => setEdit("new")}>Add a category</button></PageHead>
      <Panel flush>
        {categories.length === 0 && <Empty title="No categories yet">Add one to group your pieces.</Empty>}
        <ul className={`divide-y divide-leaf/10 ${saving ? "opacity-60" : ""}`}>
          {categories.map((c, i) => (
            <li key={c.id} className="flex flex-wrap items-center gap-4 px-5 py-4 sm:px-6">
              <span className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-cream">{c.image_path && <Image src={mediaUrl(c.image_path)} alt="" fill sizes="64px" unoptimized={c.image_path.endsWith(".svg")} className={/cutouts|\.svg$/.test(c.image_path) ? "object-contain p-1.5" : "object-cover"} />}</span>
              <span className="min-w-40 flex-1"><span className="font-semibold">{c.name}</span> {!c.is_visible && <Pill>Hidden</Pill>}<span className="block text-[0.95rem] text-moss">{c.count} {c.count === 1 ? "piece" : "pieces"}{c.description && `. ${c.description}`}</span></span>
              <span className="flex">
                <button type="button" className={icon} disabled={i === 0 || saving} aria-label={`Move ${c.name} up`} onClick={() => swap(i, i - 1)}><ArrowUp aria-hidden className="size-4" /></button>
                <button type="button" className={icon} disabled={i === categories.length - 1 || saving} aria-label={`Move ${c.name} down`} onClick={() => swap(i, i + 1)}><ArrowDown aria-hidden className="size-4" /></button>
                <button type="button" className={icon} aria-label={`Edit ${c.name}`} title="Edit" onClick={() => setEdit(c)}><Pencil aria-hidden className="size-4" /></button>
                <Confirm trigger={<Trash2 aria-hidden className="size-4" />} label={`Delete ${c.name}`} className={`${icon} text-berry`} title={`Delete ${c.name}?`} body={c.count ? `Its ${c.count} ${c.count === 1 ? "piece stays" : "pieces stay"} in the shop without a category. You can give them a new one later.` : "This category is empty, so nothing else changes."} action="Delete category" onConfirm={() => save(() => deleteCategory(c.id), `${c.name} was deleted`)} />
              </span>
            </li>
          ))}
        </ul>
      </Panel>
      <Dialog open={!!edit} onClose={() => setEdit(null)} label="Category"><Editor key={edit === "new" ? "new" : edit?.id} row={edit === "new" ? null : edit} order={categories.length + 1} onDone={() => setEdit(null)} /></Dialog>
    </>
  );
}
