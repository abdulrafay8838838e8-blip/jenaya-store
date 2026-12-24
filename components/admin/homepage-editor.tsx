"use client";

import { ArrowDown, ArrowUp, X } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { orderSections, saveInstagram, saveSection, setFeatured } from "@/lib/actions/admin";
import { mediaUrl } from "@/lib/format";
import type { InstagramPost, Section, SectionKey } from "@/lib/types";
import { Input, Switch } from "./controls";
import { useSave } from "./toast";
import { PageHead, Panel, Pill } from "./ui";
import { DropZone, useUpload } from "./upload";

const about: Record<SectionKey, { title: string; note: string; images?: number; second?: boolean; plain?: boolean }> = {
  announcement: { title: "Announcement bar", note: "The strip at the very top of every page.", plain: true },
  hero: { title: "Welcome", note: "The first thing people see.", images: 3, second: true },
  categories: { title: "Categories", note: "Shows every visible category." },
  featured: { title: "Featured products", note: "The pieces you choose below." },
  story: { title: "Your story", note: "A short introduction with one photo.", images: 1 },
  instagram: { title: "Instagram gallery", note: "Photos you choose yourself, linked to Instagram." },
  newsletter: { title: "Newsletter", note: "Where people leave their email address." },
};

function SectionForm({ s }: { s: Section }) {
  const info = about[s.key];
  const { save, saving } = useSave();
  const { upload, busy } = useUpload("homepage");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [v, setV] = useState(s);
  const set = <K extends keyof Section>(k: K, x: Section[K]) => setV((p) => ({ ...p, [k]: x }));
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(() => saveSection({ key: v.key, heading: v.heading, body: v.body, images: v.images, primary_label: v.primary_label, primary_href: v.primary_href, secondary_label: v.secondary_label, secondary_href: v.secondary_href, is_visible: v.is_visible }), `${info.title} saved`, () => setErrors({}), setErrors); }}>
      {info.plain ? (
        <>
          <Input label="Announcement" value={v.body} onChange={(x) => set("body", x)} maxLength={160} hint="For example: free delivery this week, or a new collection." error={errors.body} />
          <Input label="Link (optional)" value={v.primary_href} onChange={(x) => set("primary_href", x)} placeholder="/shop" error={errors.primary_href} />
        </>
      ) : (
        <>
          <Input label="Heading" value={v.heading} onChange={(x) => set("heading", x)} maxLength={140} error={errors.heading} />
          <Input label="Text" as="textarea" rows={3} value={v.body} onChange={(x) => set("body", x)} maxLength={1200} error={errors.body} />
          {info.images && (
            <div>
              <p className="mb-1 font-semibold">{info.images > 1 ? `Photos (up to ${info.images})` : "Photo"}</p>
              <p className="mb-2 text-[0.95rem] text-moss">{s.key === "hero" ? "Leave empty to keep the picnic cloth with cut-out pieces." : "Leave empty to keep the yarn drawing."}</p>
              <div className="flex flex-wrap gap-3">
                {v.images.map((p) => (
                  <span key={p} className="relative size-32 overflow-hidden rounded-xl bg-cream">
                    <Image src={mediaUrl(p)} alt="" fill sizes="128px" className="object-cover" />
                    <button type="button" aria-label="Remove photo" className="absolute top-1.5 right-1.5 grid size-8 place-items-center rounded-full bg-white shadow" onClick={() => set("images", v.images.filter((x) => x !== p))}><X aria-hidden className="size-4" /></button>
                  </span>
                ))}
                {v.images.length < info.images && <DropZone multiple={info.images > 1} busy={busy} label="Add photo" className="min-w-44 flex-1" onFiles={async (f) => { const p = await upload(f.slice(0, info.images! - v.images.length)); setV((x) => ({ ...x, images: [...x.images, ...p] })); }} />}
              </div>
            </div>
          )}
          {s.key !== "categories" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label={info.second ? "First button" : "Button"} value={v.primary_label} onChange={(x) => set("primary_label", x)} maxLength={40} error={errors.primary_label} />
              {s.key !== "newsletter" && <Input label="Goes to" value={v.primary_href} onChange={(x) => set("primary_href", x)} error={errors.primary_href} />}
              {info.second && <Input label="Second button" value={v.secondary_label} onChange={(x) => set("secondary_label", x)} maxLength={40} />}
              {info.second && <Input label="Goes to" value={v.secondary_href} onChange={(x) => set("secondary_href", x)} error={errors.secondary_href} />}
            </div>
          )}
        </>
      )}
      <Switch label="Show this on the site" checked={v.is_visible} onChange={(x) => set("is_visible", x)} />
      <button className="btn btn-main" disabled={saving || busy > 0}>{saving ? "Saving" : "Save section"}</button>
    </form>
  );
}

function FeaturedPicker({ products }: { products: { id: string; name: string; is_featured: boolean; is_published: boolean }[] }) {
  const { save, saving } = useSave();
  const [ids, setIds] = useState(products.filter((p) => p.is_featured).map((p) => p.id));
  return (
    <div className="mt-6 border-t border-leaf/10 pt-5">
      <p className="font-semibold">Which pieces?</p>
      <p className="mb-3 text-[0.95rem] text-moss">Choose up to 8. Four or eight fill the rows neatly.</p>
      <ul className="grid max-h-72 gap-x-6 overflow-y-auto sm:grid-cols-2">
        {products.map((p) => (
          <li key={p.id}>
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
              <input type="checkbox" className="size-5 accent-leaf" checked={ids.includes(p.id)} disabled={!ids.includes(p.id) && ids.length >= 8} onChange={(e) => setIds((l) => (e.target.checked ? [...l, p.id] : l.filter((x) => x !== p.id)))} />
              {p.name} {!p.is_published && <Pill>Hidden</Pill>}
            </label>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-soft mt-4" disabled={saving} onClick={() => save(() => setFeatured(ids), "Featured products saved")}>Save featured pieces</button>
    </div>
  );
}

function InstagramEditor({ posts }: { posts: InstagramPost[] }) {
  const { save, saving } = useSave();
  const { upload, busy } = useUpload("instagram");
  const [list, setList] = useState(posts.map(({ image_path, caption, link }) => ({ image_path, caption, link })));
  const set = (i: number, patch: object) => setList((l) => l.map((x, n) => (n === i ? { ...x, ...patch } : x)));
  return (
    <div className="mt-6 border-t border-leaf/10 pt-5">
      <p className="font-semibold">Gallery photos</p>
      <p className="mb-3 text-[0.95rem] text-moss">The first 6 are shown. This is a gallery you control, not a live feed.</p>
      <ul className="mb-4 grid gap-4 sm:grid-cols-2">
        {list.map((p, i) => (
          <li key={p.image_path + i} className="flex gap-3 rounded-xl bg-[#f7f5ec] p-3">
            <span className="relative h-24 w-20 shrink-0 overflow-hidden rounded-lg"><Image src={mediaUrl(p.image_path)} alt="" fill sizes="80px" className="object-cover" /></span>
            <span className="min-w-0 flex-1 space-y-2">
              <input aria-label={`Describe photo ${i + 1}`} placeholder="Describe the photo" maxLength={200} value={p.caption} onChange={(e) => set(i, { caption: e.target.value })} className="field min-h-10 rounded-lg px-3 py-1" />
              <input aria-label={`Instagram link for photo ${i + 1}`} placeholder="Link to the post" value={p.link} onChange={(e) => set(i, { link: e.target.value })} className="field min-h-10 rounded-lg px-3 py-1" />
              <span className="flex gap-3 text-[0.95rem]">
                {i > 0 && <button type="button" className="underline underline-offset-4" onClick={() => setList((l) => { const n = [...l]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; return n; })}>Move up</button>}
                <button type="button" className="text-berry underline underline-offset-4" onClick={() => setList((l) => l.filter((_, n) => n !== i))}>Remove</button>
              </span>
            </span>
          </li>
        ))}
      </ul>
      {list.length < 12 && <DropZone multiple busy={busy} label="Add photos" onFiles={async (f) => { const p = await upload(f.slice(0, 12 - list.length)); setList((l) => [...l, ...p.map((image_path) => ({ image_path, caption: "", link: "" }))]); }} />}
      <button type="button" className="btn btn-soft mt-4" disabled={saving || busy > 0} onClick={() => save(() => saveInstagram(list), "Gallery saved")}>Save gallery</button>
    </div>
  );
}

export function HomepageEditor({ sections, products, posts }: { sections: Section[]; products: { id: string; name: string; is_featured: boolean; is_published: boolean }[]; posts: InstagramPost[] }) {
  const { save, saving } = useSave();
  const [open, setOpen] = useState<SectionKey | null>(null);
  const movable = sections.filter((s) => s.key !== "announcement");
  const move = (i: number, by: number) => save(() => { const k = movable.map((s) => s.key); [k[i], k[i + by]] = [k[i + by], k[i]]; return orderSections(k); }, "Order updated");
  const icon = "grid size-10 place-items-center rounded-lg hover:bg-mist disabled:opacity-30";
  return (
    <>
      <PageHead title="Homepage" note="Change the words and pictures, hide a section, or move it up and down."><a href="/" target="_blank" className="btn btn-soft">See the homepage</a></PageHead>
      <div className="space-y-3">
        {[...sections.filter((s) => s.key === "announcement"), ...movable].map((s) => {
          const i = movable.indexOf(s);
          const isOpen = open === s.key;
          return (
            <Panel key={s.key} flush>
              <div className="flex items-center gap-2 px-4 py-3 sm:px-5">
                <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : s.key)} className="min-w-0 flex-1 rounded-lg px-1 py-1 text-left">
                  <span className="font-semibold">{about[s.key].title}</span> {!s.is_visible && <Pill>Hidden</Pill>}
                  <span className="block truncate text-[0.95rem] text-moss">{(s.key === "announcement" ? s.body : s.heading) || about[s.key].note}</span>
                </button>
                {i >= 0 && <><button type="button" className={icon} disabled={i === 0 || saving} aria-label={`Move ${about[s.key].title} up`} onClick={() => move(i, -1)}><ArrowUp aria-hidden className="size-4" /></button><button type="button" className={icon} disabled={i === movable.length - 1 || saving} aria-label={`Move ${about[s.key].title} down`} onClick={() => move(i, 1)}><ArrowDown aria-hidden className="size-4" /></button></>}
                <button type="button" className="btn btn-small btn-soft" onClick={() => setOpen(isOpen ? null : s.key)}>{isOpen ? "Close" : "Edit"}<span className="sr-only"> {about[s.key].title}</span></button>
              </div>
              {isOpen && (
                <div className="border-t border-leaf/10 px-5 py-5 sm:px-6">
                  <SectionForm s={s} />
                  {s.key === "featured" && <FeaturedPicker products={products} />}
                  {s.key === "instagram" && <InstagramEditor posts={posts} />}
                </div>
              )}
            </Panel>
          );
        })}
      </div>
    </>
  );
}
