"use client";

import { ImagePlus } from "lucide-react";
import Image from "next/image";
import { useId, useState } from "react";
import { startUploads } from "@/lib/actions/admin";
import { mediaUrl } from "@/lib/format";
import { putFile, shrinkImage } from "@/lib/shrink-image";
import { useToast } from "./toast";

type Folder = "products" | "categories" | "homepage" | "instagram" | "brand";
const MAX = 25 * 1024 * 1024;

/** Checks, resizes and uploads pictures, and reports each stored path. One bad file does not stop the others. */
export function useUpload(folder: Folder) {
  const toast = useToast();
  const [busy, setBusy] = useState(0);
  async function upload(files: File[]): Promise<string[]> {
    const good: File[] = [];
    for (const f of files.slice(0, 20)) {
      if (!f.type.startsWith("image/") || f.type === "image/svg+xml") toast(false, `${f.name} is not a photo. Use JPG, PNG, WebP or AVIF.`);
      else if (f.size > MAX) toast(false, `${f.name} is over 25 MB. Choose a smaller picture.`);
      else good.push(f);
    }
    if (files.length > 20) toast(false, "Only the first 20 pictures were taken. Add the rest afterwards.");
    if (!good.length) return [];
    setBusy(good.length);
    const out: string[] = [];
    try {
      const ready: File[] = [];
      for (const f of good)
        try {
          ready.push(await shrinkImage(f, folder === "brand" ? 800 : 1600));
        } catch {
          toast(false, `${f.name} could not be opened. Save it as a JPG and try again.`);
        }
      if (!ready.length) return [];
      const r = await startUploads(folder, ready.map((f) => f.type));
      if (!r.ok) {
        toast(false, r.message);
        return [];
      }
      await Promise.all(
        ready.map(async (f, i) => {
          try {
            await putFile(r.data[i].url, f);
            out[i] = r.data[i].path;
          } catch {
            toast(false, `${f.name} did not upload. Check your connection and add it again.`);
          }
          setBusy((n) => n - 1);
        }),
      );
      return out.filter(Boolean);
    } catch {
      toast(false, "The upload stopped. Check your connection and try again.");
      return out.filter(Boolean);
    } finally {
      setBusy(0);
    }
  }
  return { upload, busy };
}

export function DropZone({ onFiles, busy, multiple, label, className = "" }: { onFiles: (f: File[]) => void; busy: number; multiple?: boolean; label: string; className?: string }) {
  const id = useId();
  const [over, setOver] = useState(false);
  return (
    <label
      htmlFor={id}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); onFiles([...e.dataTransfer.files]); }}
      className={`flex min-h-32 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-5 text-center transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-berry ${over ? "border-leaf bg-mist" : "border-leaf/30 hover:bg-mist/60"} ${className}`}
    >
      <input id={id} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple={multiple} disabled={busy > 0} className="sr-only" onChange={(e) => { onFiles([...(e.target.files ?? [])]); e.target.value = ""; }} />
      <ImagePlus aria-hidden className="size-6" strokeWidth={1.6} />
      <span className="font-semibold" aria-live="polite">{busy > 0 ? `Uploading, ${busy} to go` : label}</span>
      {!busy && <span className="text-sm text-moss">Click to choose, or drop here</span>}
    </label>
  );
}

export function SingleImage({ folder, path, onChange, label, contain }: { folder: Folder; path: string | null; onChange: (p: string | null) => void; label: string; contain?: boolean }) {
  const { upload, busy } = useUpload(folder);
  const pick = async (f: File[]) => {
    const [p] = await upload(f.slice(0, 1));
    if (p) onChange(p);
  };
  return (
    <div>
      <p className="mb-1 font-semibold">{label}</p>
      <div className="flex flex-wrap gap-3">
        {path && (
          <div>
            <div className="relative size-32 overflow-hidden rounded-xl bg-cream">
              <Image src={mediaUrl(path)} alt="" fill sizes="128px" unoptimized={path.endsWith(".svg")} className={contain || path.includes("/cutouts/") || path.endsWith(".svg") ? "object-contain p-2" : "object-cover"} />
            </div>
            <button type="button" className="mt-1 min-h-9 text-[0.95rem] underline underline-offset-4" onClick={() => onChange(null)}>Remove</button>
          </div>
        )}
        <DropZone onFiles={pick} busy={busy} label={path ? "Replace picture" : "Add picture"} className="min-w-44 flex-1 self-start" />
      </div>
    </div>
  );
}
