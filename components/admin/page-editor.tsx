"use client";

import { useState } from "react";
import { savePage } from "@/lib/actions/admin";
import type { ContentPage } from "@/lib/types";
import { Input, Switch } from "./controls";
import { useSave } from "./toast";
import { Panel, Pill } from "./ui";

function Editor({ page }: { page: ContentPage }) {
  const { save, saving } = useSave();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [v, setV] = useState({ title: page.title, body: page.body, is_approved: page.is_approved });
  const gaps = v.body.match(/\[[^\]]+\]/g)?.length ?? 0;
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(() => savePage({ slug: page.slug, ...v }), v.is_approved ? "Saved and approved" : "Draft saved", undefined, setErrors); }}>
      <Input label="Title" value={v.title} maxLength={120} error={errors.title} onChange={(title) => setV((p) => ({ ...p, title }))} />
      <Input label="Text" as="textarea" rows={18} value={v.body} error={errors.body} onChange={(body) => setV((p) => ({ ...p, body }))} hint="Start a line with ## for a heading, or with - for a list. Leave an empty line between paragraphs." />
      <Switch label="Approved" note={gaps ? `${gaps} ${gaps === 1 ? "gap" : "gaps"} in [square brackets] still to fill in first.` : "Removes the draft notice from this page."} checked={v.is_approved} disabled={gaps > 0 && !v.is_approved} onChange={(is_approved) => setV((p) => ({ ...p, is_approved }))} />
      <div className="flex flex-wrap gap-3">
        <button className="btn btn-main" disabled={saving}>{saving ? "Saving" : "Save page"}</button>
        <a href={`/${page.slug}`} target="_blank" className="btn btn-soft">See the page</a>
      </div>
    </form>
  );
}

export function PageEditor({ pages }: { pages: ContentPage[] }) {
  const [slug, setSlug] = useState(pages[0]?.slug);
  const page = pages.find((p) => p.slug === slug);
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[16rem_1fr]">
      <Panel flush>
        <ul className="p-2">
          {pages.map((p) => (
            <li key={p.slug}><button type="button" aria-current={p.slug === slug ? "true" : undefined} onClick={() => setSlug(p.slug)} className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-3 text-left hover:bg-mist aria-[current=true]:bg-mist aria-[current=true]:font-semibold">{p.title}<Pill tone={p.is_approved ? "bg-sage" : "bg-butter"}>{p.is_approved ? "Live" : "Draft"}</Pill></button></li>
          ))}
        </ul>
      </Panel>
      {page && <Panel><Editor key={page.slug + page.updated_at} page={page} /></Panel>}
    </div>
  );
}
