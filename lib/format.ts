/** Money arrives as integer paisa. 125000 becomes "Rs 1,250". */
export function money(paisa: number, symbol = "Rs") {
  const whole = paisa % 100 === 0;
  return `${symbol} ${(paisa / 100).toLocaleString("en-PK", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

/** "1,250.50" typed by a person becomes 125050 paisa, without floating-point maths. */
export function toPaisa(input: string): number | null {
  const m = input.replace(/[,\s]/g, "").match(/^(\d{1,9})(?:\.(\d{1,2}))?$/);
  return m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : null;
}
export const fromPaisa = (paisa: number | null | undefined) =>
  paisa == null ? "" : paisa % 100 === 0 ? String(paisa / 100) : (paisa / 100).toFixed(2);

const zone = "Asia/Karachi";
export const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: zone });
export const dayTime = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: zone });

export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

/** A path starting with / ships with the site. Anything else lives in the Supabase "media" bucket. */
export function mediaUrl(path: string) {
  if (path.startsWith("/")) return path;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/media/${path}`;
}

export function whatsappLink(number: string, text?: string) {
  let d = number.replace(/\D/g, "");
  if (d.startsWith("0")) d = "92" + d.slice(1);
  return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
