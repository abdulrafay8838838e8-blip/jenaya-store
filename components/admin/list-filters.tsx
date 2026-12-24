"use client";

import { Search } from "lucide-react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useTransition } from "react";

export function ListFilters({ search, filters }: { search?: string; filters: { name: string; label: string; options: [string, string][] }[] }) {
  const params = useSearchParams();
  const path = usePathname();
  const router = useRouter();
  const [pending, start] = useTransition();
  const set = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    if (value) next.set(name, value);
    else next.delete(name);
    start(() => router.push(`${path}?${next}`));
  };
  return (
    <div className={`mb-4 flex flex-wrap gap-3 ${pending ? "opacity-60" : ""}`} aria-busy={pending}>
      {search && (
        <form role="search" className="relative min-w-60 flex-1" onSubmit={(e) => { e.preventDefault(); set("q", String(new FormData(e.currentTarget).get("q")).trim()); }}>
          <input key={params.get("q")} name="q" type="search" aria-label={search} placeholder={search} defaultValue={params.get("q") ?? ""} className="field rounded-xl bg-white pr-12" />
          <button aria-label="Search" className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-lg hover:bg-mist"><Search aria-hidden className="size-[1.1rem]" /></button>
        </form>
      )}
      {filters.map((f) => (
        <select key={f.name} aria-label={f.label} value={params.get(f.name) ?? ""} onChange={(e) => set(f.name, e.target.value)} className="field w-auto rounded-xl bg-white">
          {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      ))}
    </div>
  );
}
