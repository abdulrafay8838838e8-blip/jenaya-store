"use client";

/** Resizes a photo in the browser before upload, so phone pictures arrive quickly and the shop stays fast. */
export async function shrinkImage(file: File, max: number, type: "image/webp" | "image/jpeg" = "image/webp"): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size < 600_000 && ["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    bitmap.close();
    return file;
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  if (type === "image/jpeg") {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.86));
  if (!blob) throw new Error("This picture could not be read.");
  // Some browsers cannot write WebP and return PNG instead, so trust the blob's own type
  return new File([blob], file.name.replace(/\.\w+$/, "") + (blob.type === "image/webp" ? ".webp" : blob.type === "image/png" ? ".png" : ".jpg"), { type: blob.type });
}

export async function putFile(url: string, file: File) {
  const r = await fetch(url, { method: "PUT", headers: { "content-type": file.type, "cache-control": "max-age=31536000" }, body: file });
  if (!r.ok) throw new Error(`Upload failed (${r.status})`);
}
