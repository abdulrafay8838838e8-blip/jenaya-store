"use client";

import { SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";

export function ShopFilters({ categories, total, symbol }: { categories: { name: string; slug: string }[]; total: number; symbol: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const active = ["min", "max", "available", "featured"].filter((k) => params.get(k)).length;
  const [open, setOpen] = useState(active > 0);
  const current = params.get("category");

  function href(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params);
    next.delete("page");
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    return `/shop${next.size ? `?${next}` : ""}`;
  }
  const go = (changes: Record<string, string | null>) => start(() => router.push(href(changes), { scroll: false }));
  const chip = "btn btn-small whitespace-nowrap ring-[1.5px] ring-inset";

  return (
    <div className="mt-8 mb-9">
      <nav aria-label="Categories" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-3 sm:-mx-8 sm:px-8 lg:mx-0 lg:flex-wrap lg:px-0">
        {[{ name: "Everything", slug: "" }, ...categories].map((c) => {
          const on = (current ?? "") === c.slug;
          return (
            <Link key={c.slug} href={href({ category: c.slug || null })} scroll={false} aria-current={on ? "true" : undefined} className={`${chip} ${on ? "bg-leaf text-ivory ring-leaf" : "bg-paper ring-leaf/20 hover:bg-mist"}`}>
              {c.name}
            </Link>
          );
        })}
      </nav>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className={pending ? "opacity-50" : ""}>
          {total} {total === 1 ? "piece" : "pieces"}
        </p>
        <div className="flex items-center gap-2">
          <button type="button" className={`${chip} bg-paper ring-leaf/20 hover:bg-mist`} aria-expanded={open} aria-controls="filters" onClick={() => setOpen(!open)}>
            <SlidersHorizontal aria-hidden className="size-4" /> Filters{active > 0 && ` (${active})`}
          </button>
          <label className="sr-only" htmlFor="sort">
            Sort by
          </label>
          <select id="sort" className="min-h-10 rounded-full border-[1.5px] border-leaf/20 bg-paper px-4 text-[0.95rem] font-semibold" value={params.get("sort") ?? "newest"} onChange={(e) => go({ sort: e.target.value === "newest" ? null : e.target.value })}>
            <option value="newest">Newest first</option>
            <option value="price-low">Price: low to high</option>
            <option value="price-high">Price: high to low</option>
          </select>
        </div>
      </div>
      {open && (
        <form
          id="filters"
          className="pop-in mt-4 flex flex-wrap items-end gap-x-6 gap-y-4 rounded-3xl bg-cream p-5"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            go({ min: String(f.get("min") || "") || null, max: String(f.get("max") || "") || null, available: f.get("available") ? "1" : null, featured: f.get("featured") ? "1" : null });
          }}
        >
          <fieldset className="flex items-end gap-2">
            <legend className="mb-1.5 font-semibold">Price ({symbol})</legend>
            <input name="min" inputMode="numeric" pattern="[0-9,]*" placeholder="From" aria-label="Lowest price" defaultValue={params.get("min") ?? ""} className="field w-28" />
            <input name="max" inputMode="numeric" pattern="[0-9,]*" placeholder="To" aria-label="Highest price" defaultValue={params.get("max") ?? ""} className="field w-28" />
          </fieldset>
          <label className="flex min-h-12 items-center gap-2.5">
            <input type="checkbox" name="available" defaultChecked={params.get("available") === "1"} className="size-5 accent-leaf" /> In stock only
          </label>
          <label className="flex min-h-12 items-center gap-2.5">
            <input type="checkbox" name="featured" defaultChecked={params.get("featured") === "1"} className="size-5 accent-leaf" /> Featured pieces
          </label>
          <button className="btn btn-main" disabled={pending}>
            Show pieces
          </button>
          {active > 0 && (
            <button type="button" className="link min-h-11" onClick={(e) => { e.currentTarget.form?.querySelectorAll("input").forEach((i) => { i.value = ""; i.checked = false; }); go({ min: null, max: null, available: null, featured: null }); }}>
              Clear
            </button>
          )}
        </form>
      )}
    </div>
  );
}
