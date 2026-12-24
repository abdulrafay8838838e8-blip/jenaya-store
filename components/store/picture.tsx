import Image from "next/image";
import { mediaUrl } from "@/lib/format";
import type { ProductImage } from "@/lib/types";

const tints = ["bg-pink", "bg-butter", "bg-mist", "bg-lavender"];
/** A steady colour per product, so a piece looks the same everywhere it appears. */
export const tint = (seed: string) => tints[[...seed].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % tints.length];

export function Picture({ image, name, sizes, eager, decorative }: { image?: Pick<ProductImage, "storage_path" | "alt" | "is_cutout">; name: string; sizes: string; eager?: boolean; decorative?: boolean }) {
  if (!image)
    return (
      <Image src="/assets/yarn.svg" alt="" width={320} height={300} unoptimized className="absolute inset-0 m-auto w-1/2 opacity-70" />
    );
  return (
    <Image
      src={mediaUrl(image.storage_path)}
      alt={decorative ? "" : image.alt || name}
      fill
      sizes={sizes}
      loading={eager ? "eager" : "lazy"}
      className={image.is_cutout ? "sticker object-contain p-[9%]" : "object-cover"}
    />
  );
}
