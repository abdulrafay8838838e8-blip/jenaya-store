"use client";

import { useState } from "react";
import type { ProductImage } from "@/lib/types";
import { Picture, tint } from "./picture";

export function Gallery({ images, name, seed }: { images: ProductImage[]; name: string; seed: string }) {
  const [at, setAt] = useState(0);
  const current = images[Math.min(at, images.length - 1)];
  return (
    <div>
      <div className={`relative aspect-square overflow-hidden rounded-[2.25rem] ${tint(seed)}`}>
        <div key={current?.id ?? "none"} className="pop-in absolute inset-0">
          <Picture image={current} name={name} sizes="(min-width: 1024px) 620px, 100vw" eager />
        </div>
      </div>
      {images.length > 1 && (
        <ul className="mt-3 flex gap-3 overflow-x-auto p-1">
          {images.map((img, i) => (
            <li key={img.id}>
              <button type="button" onClick={() => setAt(i)} aria-label={`Show picture ${i + 1} of ${images.length}`} aria-current={i === at ? "true" : undefined} className={`relative block size-20 overflow-hidden rounded-2xl ring-leaf aria-[current=true]:ring-[3px] ${tint(seed)}`}>
                <Picture image={{ ...img, alt: " " }} name="" sizes="80px" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
